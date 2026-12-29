/** Puts a person in a ministry. Someone can be in several. The row is removed when they leave. */
const MinistryMembership = defineModel_('MinistryMembership', {
  belongsTo: ['Person', 'Ministry'],

  validate({ id, person_id, ministry_id }) {
    if (!canServeIn_(Ministry.find(ministry_id), Person.find(person_id).type)) return { ministry_id: t_('problems.notAllowed') };
    const isRepeat = MinistryMembership.where({ person_id, ministry_id }).some((other) => other.id !== id);
    return isRepeat ? { ministry_id: t_('problems.taken') } : {};
  },
});
