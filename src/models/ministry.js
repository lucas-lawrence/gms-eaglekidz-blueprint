/** A ministry people can join, such as Usher. Each local church has its own list. */
const Ministry = defineModel_('Ministry', {
  columns: {
    name: { type: 'string', required: true, unique: true, pattern: /^[^|]+$/ },
    ministers_only: { type: 'boolean', default: false },
    active: { type: 'boolean', required: true, default: true },
  },

  validate(ministry) {
    const errors = {};
    const key = nameKey_(ministry.name);
    if (!key) errors.name = t_('problems.invalid');
    else if (Ministry.all().some(({ id, name }) => id !== ministry.id && nameKey_(name) === key)) errors.name = t_('problems.taken');
    if (ministry.ministers_only && ministry.id) {
      const members = new Set(MinistryMembership.where({ ministry_id: ministry.id }).map(({ person_id }) => person_id));
      if (Person.all().some(({ id, type }) => members.has(id) && type !== 'minister')) errors.ministers_only = t_('problems.ministryHasKids');
    }
    return errors;
  },
});

/** Whether a kid, minister or other adult can be in this ministry. */
function canServeIn_(ministry, type) {
  return type === 'minister' || (type === 'kid' && !ministry.ministers_only);
}

/** The ministries to show on someone's form: the open ones, and any they are already in. */
function ministriesFor_(type, currentIds) {
  return Ministry.all().filter((ministry) => canServeIn_(ministry, type) && (ministry.active || currentIds.includes(ministry.id)));
}

/** The names of everyone's ministries, by person id. */
function ministryNames_() {
  const members = {};
  MinistryMembership.all().forEach(({ person_id, ministry_id }) => {
    (members[ministry_id] = members[ministry_id] || []).push(person_id);
  });
  const names = {};
  Ministry.all().forEach(({ id, name }) => (members[id] || []).forEach((person) => {
    (names[person] = names[person] || []).push(name);
  }));
  return names;
}
