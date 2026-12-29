/** What a role may do is decided in code, by `roles` in src/config/routes.js. */
const Role = defineModel_('Role', {
  columns: {
    name: { type: 'string', required: true, unique: true },
  },
});
