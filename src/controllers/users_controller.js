const UsersController = {
  index(request) {
    const roleNames = namesById_(Role);
    const users = User.all().map((user) => ({ ...user, role: roleNames[user.role_id] || 'No role' }));
    return render_('users/index', { title: 'Users', users, canEdit: User.canWrite() });
  },

  show(request) {
    const user = User.find(request.params.id);
    if (!user) return render_('errors/not_found', { title: 'Page not found' });
    return render_('users/show', { title: recordName_(User, user), user, canEdit: User.canWrite() });
  },

  add(request) {
    return showUserForm_({ active: true });
  },

  edit(request) {
    const user = User.find(request.params.id);
    if (!user) return render_('errors/not_found', { title: 'Page not found' });
    return showUserForm_(user);
  },

  /** Adds a user, or changes one if the form sent an id. */
  save(request) {
    const { id, name, role_id, active } = request.params;
    const email = String(request.params.email || '').toLowerCase();

    // A typing mistake here would lock you out.
    if (id === request.user.id && email !== request.user.email.trim().toLowerCase()) {
      throw validationError_('User', { email: 'can\'t be changed on your own account' });
    }

    const attributes = { email, name, role_id, active };
    const view = (user) => ({ label: 'View user', url: urlFor_('users/show', { id: user.id }) });
    const back = { label: 'Back to users', url: urlFor_('users') };
    if (id) {
      const user = User.update(id, attributes);
      // Turning someone off and on again then signs them out everywhere.
      if (!user.active && usesEmailCode_()) endSignIns_(user.id);
      return { message: 'Changes saved.', links: [back, view(user)] };
    }
    const user = User.create(attributes);
    return {
      message: usesEmailCode_()
        ? `User added. No email has been sent. Give them the link to this app. When they enter ${email} there, they get a code to sign in.`
        : `User added. If this app runs as each visitor, also share the Sheet with ${email}.`,
      links: [back, view(user), { label: 'Add another', url: urlFor_('users/new') }],
    };
  },
};

function showUserForm_(record) {
  return render_('users/form', {
    title: record.id ? 'Edit user' : 'Add user',
    record,
    isSelf: record.id === currentRequest_.user.id,
    roles: optionsFor_(Role),
  });
}
