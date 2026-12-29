/** What a role may do is decided in code, by `roles` in src/config/routes.js. */
const Role = defineModel_('Role', {
  columns: {
    name: { type: 'string', required: true, unique: true },
  },
  label: (role) => roleLabel_(role.name),
});

/** A role's name in the visitor's language, if there is one. */
function roleLabel_(name) {
  return hasText_(`roles.${name}`) ? t_(`roles.${name}`) : name;
}
