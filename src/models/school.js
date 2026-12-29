/** A school. Kids point to it, so the app can show who goes to the same one. */
const School = defineModel_('School', {
  columns: {
    name: { type: 'string', required: true, unique: true },
    notes: { type: 'string' },
  },

  validate(school) {
    if (!nameKey_(school.name)) return { name: t_('problems.invalid') };
    const same = findSchool_(school.name);
    return same && same.id !== school.id ? { name: t_('problems.taken') } : {};
  },
});

function findSchool_(name) {
  const key = nameKey_(name);
  return (key && School.all().find((school) => nameKey_(school.name) === key)) || null;
}
