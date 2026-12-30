const UsersController = {
  index(request) {
    const roleNames = namesById_(Role);
    const people = namesById_(Person);
    const users = User.all().map((user) => ({ ...user, person: people[user.person_id] || '', role: roleNames[user.role_id] || t_('users.noRole') }));
    return render_('users/index', { title: t_('users.title'), users, canEdit: User.canWrite() });
  },

  show(request) {
    const user = User.find(request.params.id);
    if (!user) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('users/show', { title: recordName_(User, user), user, canEdit: User.canWrite() });
  },

  /**
   * Starts empty, or with the details of the person in the link. Nobody has access
   * until an admin saves this form, whatever email is on the person's own page.
   */
  add(request) {
    const person = request.params.person ? Person.find(request.params.person) : null;
    if (!person || person.type === 'adult' || person.status !== 'active') return showUserForm_({ active: true });

    const users = User.all();
    const linked = users.find(({ person_id }) => person_id === person.id);
    if (linked) return render_('users/show', { title: recordName_(User, linked), user: linked, canEdit: User.canWrite() });

    // An account made before the person was added only needs the link.
    const email = String(person.email || '').trim().toLowerCase();
    const existing = email && users.find((user) => !user.person_id && String(user.email).trim().toLowerCase() === email);
    if (existing) return showUserForm_({ ...existing, person_id: person.id }, t_('users.linkExisting', { name: person.name }));

    const [member] = Role.where({ name: 'member' });
    return showUserForm_({ email, name: person.name, role_id: member ? member.id : null, person_id: person.id, active: true });
  },

  /** A list of emails and roles, to give several people access at once. */
  addSeveral() {
    const [member] = Role.where({ name: 'member' });
    return render_('users/add', { title: t_('users.addSeveral'), lookup: accountLookup_(), roles: optionsFor_(Role), role: member ? member.id : '' });
  },

  edit(request) {
    const user = User.find(request.params.id);
    if (!user) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showUserForm_(user);
  },

  /** Adds a user, or changes one if the form sent an id. */
  save(request) {
    const { id, name, role_id, person_id, active } = request.params;
    const email = String(request.params.email || '').toLowerCase();

    // A typing mistake here would lock you out.
    if (id === request.user.id && email !== request.user.email.trim().toLowerCase()) {
      throw validationError_('User', { email: t_('problems.ownEmail') });
    }

    const attributes = { email, name, role_id, person_id, active };
    const view = (user) => ({ label: t_('users.view'), url: urlFor_('users/show', { id: user.id }) });
    const back = { label: t_('users.back'), url: urlFor_('users') };
    const toPerson = person_id ? [{ label: t_('people.view'), url: urlFor_('people/show', { id: person_id }) }] : [];
    if (id) {
      const user = User.update(id, attributes);
      // Turning someone off and on again then signs them out everywhere.
      if (!user.active && usesEmailCode_()) endSignIns_(user.id);
      return { message: t_('common.changesSaved'), links: [back, view(user), ...toPerson] };
    }
    const user = User.create(attributes);
    return {
      message: usesEmailCode_()
        ? t_('users.added', { email })
        : t_('users.addedGoogle', { email }),
      links: [back, view(user), ...toPerson, { label: t_('users.addAnother'), url: urlFor_('users/new') }],
    };
  },

  /** Adds everyone in the list, or nobody if one row has a problem. The fields are `email:<n>`, `role:<n>` and `person:<n>`. */
  saveSeveral(request) {
    const { params } = request;
    const rows = Object.keys(params).filter((name) => /^email:\d+$/.test(name)).map((field) => {
      const number = field.split(':')[1];
      return { field, number, email: cleanEmail_(params[field]), roleId: params[`role:${number}`], personId: params[`person:${number}`] || '' };
    });
    const filled = rows.filter(({ email }) => email);
    if (!filled.length) throw validationError_('User', { [rows.length ? rows[0].field : 'email']: t_('problems.required') });
    if (filled.length > 100) throw namedError_('Refused', t_('users.tooMany'));

    return withLock_(() => {
      const lookup = accountLookup_();
      const errors = {};
      const users = filled.map(({ field, number, email, roleId, personId }, index) => {
        const { state, id = null, name = '' } = hasOwn_(lookup, email) ? lookup[email] : {};
        if (state === 'user') errors[field] = t_('problems.hasAccount');
        else if (state === 'linked') errors[field] = t_('problems.personHasAccount', { name });
        else if (filled.slice(0, index).some((other) => other.email === email)) errors[field] = t_('problems.inListTwice');
        // Only the person who was shown on the page is linked, because the link decides what they see.
        else if ((id || '') !== personId) errors[field] = t_('problems.personChanged');
        const attributes = { email, name, role_id: roleId, person_id: id, active: true };
        try {
          if (!errors[field]) User.check(attributes);
        } catch (error) {
          if (error.name !== 'ValidationError') throw error;
          Object.entries(error.errors).forEach(([column, problem]) => { errors[column === 'role_id' ? `role:${number}` : field] = problem; });
        }
        return attributes;
      });
      if (Object.keys(errors).length) throw validationError_('User', errors);
      User.createAll(users);
      return {
        message: t_(usesEmailCode_() ? 'users.addedSeveral' : 'users.addedSeveralGoogle', { count: users.length }),
        links: [{ label: t_('users.back'), url: urlFor_('users') }, { label: t_('users.addMore'), url: urlFor_('users/add') }],
      };
    });
  },
};

/**
 * What the app knows about each email: { email: { state, id, name, detail } }.
 * - person: one active kid or minister has it, so the account is linked to them.
 * - shared: several people have it, such as a kid with their parent's email.
 * - linked: its person already has an account, with another email.
 * - user: it already has an account.
 */
function accountLookup_() {
  const users = User.all();
  const linked = new Set(users.map(({ person_id }) => person_id).filter(Boolean));
  const lookup = {};
  Person.all().filter(({ type, status, email }) => type !== 'adult' && status === 'active' && email).forEach((person) => {
    const email = cleanEmail_(person.email);
    const { id, name, type, position } = person;
    const state = linked.has(id) ? 'linked' : 'person';
    lookup[email] = lookup[email] ? { state: 'shared' }
      : { state, name, detail: `${choiceLabel_('type', type)}, ${choiceLabel_('position', position)}`, ...(state === 'person' ? { id } : {}) };
  });
  users.forEach(({ email }) => { lookup[cleanEmail_(email)] = { state: 'user' }; });
  return lookup;
}

/** `note` is shown above the form, such as why it opened with an account that is already there. */
function showUserForm_(record, note = '') {
  return render_('users/form', {
    title: t_(record.id ? 'users.edit' : 'users.add'),
    record,
    note,
    isSelf: record.id === currentRequest_.user.id,
    roles: optionsFor_(Role),
    people: Person.all().filter(({ id, type, status }) => id === record.person_id || (type !== 'adult' && status === 'active'))
      .sort(byName_).map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` })),
  });
}
