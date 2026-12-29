/** People who can open the app. They sign in with this Google account. */
const User = defineModel_('User', {
  columns: {
    email: { type: 'string', required: true, unique: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    name: { type: 'string' },
    person_id: { type: 'string', references: 'Person' },
    active: { type: 'boolean', default: true },
  },
  belongsTo: ['Role'],

  /** Keeps at least one active admin, so people can't all be locked out. */
  validate(user, previous) {
    const [admin] = Role.where({ name: 'admin' });
    const isActiveAdmin = (person) => Boolean(admin && person && person.active && person.role_id === admin.id);
    if (!isActiveAdmin(previous) || isActiveAdmin(user)) return {};
    if (User.all().some((other) => other.id !== user.id && isActiveAdmin(other))) return {};

    return user.active ? { role_id: t_('problems.onlyAdminRole') } : { active: t_('problems.onlyAdminActive') };
  },
});
