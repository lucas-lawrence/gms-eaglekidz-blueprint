/** A school. Kids point to it, so the app can show who goes to the same one. */
const School = defineModel_('School', {
  columns: {
    name: { type: 'string', required: true, unique: true },
    notes: { type: 'string' },
  },

  validate(school) {
    if (!schoolKey_(school.name)) return { name: t_('problems.invalid') };
    const same = findSchool_(school.name);
    return same && same.id !== school.id ? { name: t_('problems.taken') } : {};
  },
});

/** What makes two names the same school: "St. Hilda's" and "st hildas" are one. */
function schoolKey_(name) {
  return String(name || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function findSchool_(name) {
  const key = schoolKey_(name);
  return (key && School.all().find((school) => schoolKey_(school.name) === key)) || null;
}
