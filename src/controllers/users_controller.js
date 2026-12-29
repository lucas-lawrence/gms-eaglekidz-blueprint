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
};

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
