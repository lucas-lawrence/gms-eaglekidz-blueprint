/** From lowest to highest. docs/ministry.md explains what each one needs. */
const POSITIONS_ = ['simpatisan', 'member', 'sponsor_to_be', 'sponsor', 'cg_leader', 'coach', 'team_leader', 'pastor'];

/**
 * Everyone the ministry keeps a record of: kids, ministers and other adults,
 * such as parents. A guardian is any person linked to a kid by a Guardianship.
 */
const Person = defineModel_('Person', {
  table: 'people',
  columns: {
    name: { type: 'string', required: true },
    type: { type: 'string', required: true, choices: ['kid', 'minister', 'adult'] },
    born_on: { type: 'date' },
    gender: { type: 'string', choices: ['female', 'male'] },
    whatsapp: { type: 'phone' },
    address_id: { type: 'string', references: 'Address' },
    school: { type: 'string' },
    grade: { type: 'string', choices: ['preschool', 'kindergarten', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] },
    class: { type: 'string', choices: ['little_eagle', 'allstars', 'super_trooper', 'voltage'] },
    position: { type: 'string', choices: POSITIONS_ },
    followed_up_by_id: { type: 'string', references: 'Person' },
    nij: { type: 'string', unique: true },
    water_baptised: { type: 'boolean' },
    water_baptised_on: { type: 'date' },
    holy_spirit_baptised: { type: 'boolean' },
    status: { type: 'string', required: true, default: 'active', choices: ['active', 'graduated', 'left'] },
    status_on: { type: 'date' },
    notes: { type: 'string' },
  },

  validate(person, previous) {
    const errors = {};
    if (person.type === 'kid' && !person.born_on) errors.born_on = t_('problems.required');
    if (person.type !== 'adult' && !person.position) errors.position = t_('problems.required');
    if (person.type !== 'kid' && person.class) errors.class = t_('problems.kidsOnly');
    if (person.type === 'adult' && person.position) errors.position = t_('problems.notForAdults');
    if (person.born_on > today_()) errors.born_on = t_('problems.future');

    const { water_baptised_on: baptisedOn } = person;
    if (baptisedOn && !person.water_baptised) errors.water_baptised_on = t_('problems.notBaptised');
    else if (baptisedOn > today_()) errors.water_baptised_on = t_('problems.future');
    else if (baptisedOn && person.born_on && baptisedOn < person.born_on) errors.water_baptised_on = t_('problems.beforeBirth');

    if (previous && !person.whatsapp && Guardianship.where({ guardian_id: person.id, main: true }).length) {
      errors.whatsapp = t_('problems.mainNeedsPhone');
    }

    // Following up: the leader is a Sponsor or above, and higher than the person.
    const rank = (someone) => POSITIONS_.indexOf(someone.position);
    const canFollowUp = (leader, follower) => rank(leader) >= POSITIONS_.indexOf('sponsor') && rank(leader) > rank(follower);
    const changed = (column) => !previous || previous[column] !== person[column];
    if (!errors.position && (changed('position') || changed('followed_up_by_id'))) {
      const everyone = Person.all();
      const leader = everyone.find(({ id }) => id === person.followed_up_by_id);
      if (leader && (leader.id === person.id || !canFollowUp(leader, person))) errors.followed_up_by_id = t_('problems.leaderTooLow');
      if (previous && everyone.some((other) => other.followed_up_by_id === person.id && !canFollowUp(person, other))) {
        errors.position = t_('problems.tooLowForFollowers');
      }
    }
    return errors;
  },
});

/** The usual class for each grade. Only a suggestion for a new kid. */
function usualClass_(grade) {
  if (grade === 'preschool') return 'little_eagle';
  if (grade === 'kindergarten') return 'allstars';
  if (Number(grade) <= 3) return 'super_trooper';
  return Number(grade) <= 7 ? 'voltage' : null;
}

/** Full years between two days, such as '2015-03-12' and '2026-12-29'. */
function yearsBetween_(start, end) {
  const years = Number(end.slice(0, 4)) - Number(start.slice(0, 4));
  return end.slice(5) < start.slice(5) ? years - 1 : years;
}
