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

  add(request) {
    return showUserForm_({ active: true });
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
    if (id) {
      const user = User.update(id, attributes);
      // Turning someone off and on again then signs them out everywhere.
      if (!user.active && usesEmailCode_()) endSignIns_(user.id);
      return { message: t_('common.changesSaved'), links: [back, view(user)] };
    }
    const user = User.create(attributes);
    return {
      message: usesEmailCode_()
        ? t_('users.added', { email })
        : t_('users.addedGoogle', { email }),
      links: [back, view(user), { label: t_('users.addAnother'), url: urlFor_('users/new') }],
    };
  },
};

function showUserForm_(record) {
  return render_('users/form', {
    title: t_(record.id ? 'users.edit' : 'users.add'),
    record,
    isSelf: record.id === currentRequest_.user.id,
    roles: optionsFor_(Role),
    people: Person.all().filter(({ id, type, status }) => id === record.person_id || (type !== 'adult' && status === 'active'))
      .sort(byName_).map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` })),
  });
}
