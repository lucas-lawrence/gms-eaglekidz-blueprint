/** From lowest to highest. docs/ministry.md explains what each one needs. */
const POSITIONS_ = ['simpatisan', 'member', 'sponsor_to_be', 'sponsor', 'cg_leader', 'coach', 'team_leader', 'pastor'];

/** A kid can be anything up to Coach. */
const MINISTER_POSITIONS_ = ['team_leader', 'pastor'];

/** The courses of the Leadership Development Program (LDP). Each one is a yes or no column. */
const COURSES_ = {
  msj: ['msj_1', 'msj_2', 'msj_3', 'msj_4'],
  cgt: ['cgt_1', 'cgt_2', 'cgt_3'],
};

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
    email: { type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    address_id: { type: 'string', references: 'Address' },
    school_id: { type: 'string', references: 'School' },
    grade: { type: 'string', choices: ['preschool', 'nursery_1', 'nursery_2', 'kindergarten', 'kindergarten_1', 'kindergarten_2', 'kindergarten_3', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] },
    class: { type: 'string', choices: ['little_eagle', 'allstars', 'super_trooper', 'voltage'] },
    position: { type: 'string', choices: POSITIONS_ },
    followed_up_by_id: { type: 'string', references: 'Person' },
    nij: { type: 'string', unique: true },
    water_baptised: { type: 'boolean' },
    water_baptised_on: { type: 'date' },
    holy_spirit_baptised: { type: 'boolean' },
    msj_1: { type: 'boolean' },
    msj_2: { type: 'boolean' },
    msj_3: { type: 'boolean' },
    msj_4: { type: 'boolean' },
    cgt_1: { type: 'boolean' },
    cgt_2: { type: 'boolean' },
    cgt_3: { type: 'boolean' },
    status: { type: 'string', required: true, default: 'active', choices: ['active', 'graduated', 'left'] },
    status_on: { type: 'date' },
    left_reason: { type: 'string', choices: ['other_church', 'moved_away', 'inactive', 'other'] },
    serving_since: { type: 'date' },
    // The day the grade was right. Use currentGrade_ to read the grade.
    grade_on: { type: 'date' },
    notes: { type: 'string' },
  },

  validate(person, previous) {
    const errors = {};
    if (person.type === 'kid' && !person.born_on) errors.born_on = t_('problems.required');
    if (person.type !== 'adult' && !person.position) errors.position = t_('problems.required');
    if (person.type === 'adult' && person.class) errors.class = t_('problems.notForAdults');
    // Only when it is new, so a kid who was saved with one before can still be corrected step by step.
    const isNewPosition = !previous || previous.position !== person.position || previous.type !== person.type;
    if (isNewPosition && !fitsPosition_(person.type, person.position)) errors.position = t_('problems.kidPositionTooHigh');
    if (person.type === 'adult' && person.position) errors.position = t_('problems.notForAdults');
    if (person.born_on > today_()) errors.born_on = t_('problems.future');
    if (person.status_on > today_()) errors.status_on = t_('problems.future');
    else if (person.status_on && person.born_on && person.status_on < person.born_on) errors.status_on = t_('problems.beforeBirth');
    if (person.left_reason && person.status !== 'left') errors.left_reason = t_('problems.onlyIfLeft');
    if (person.serving_since > today_()) errors.serving_since = t_('problems.future');
    else if (person.serving_since && person.born_on && person.serving_since < person.born_on) errors.serving_since = t_('problems.beforeBirth');

    const { water_baptised_on: baptisedOn } = person;
    if (baptisedOn && !person.water_baptised) errors.water_baptised_on = t_('problems.notBaptised');
    else if (baptisedOn > today_()) errors.water_baptised_on = t_('problems.future');
    else if (baptisedOn && person.born_on && baptisedOn < person.born_on) errors.water_baptised_on = t_('problems.beforeBirth');

    if (previous && !person.whatsapp && Guardianship.where({ guardian_id: person.id, main: true }).length) {
      errors.whatsapp = t_('problems.mainNeedsPhone');
    }

    if (previous) Object.assign(errors, { ...groupProblems_(person, previous), ...errors });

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

/** Whether a kid or a minister can have this position. */
function fitsPosition_(type, position) {
  return type !== 'kid' || !MINISTER_POSITIONS_.includes(position);
}

/** Whether someone has this position or a higher one. */
function hasPosition_(person, position) {
  return POSITIONS_.indexOf(person.position) >= POSITIONS_.indexOf(position);
}

/** The names of the courses someone has passed, from COURSES_.msj or COURSES_.cgt. */
function passedCourses_(person, courses) {
  return courses.filter((course) => person[course]).map(columnLabel_);
}

/** Changes that don't fit with the CGs someone is in now. */
function groupProblems_(person, previous) {
  const changed = ['type', 'class', 'position', 'status'].some((column) => previous[column] !== person[column]);
  if (!changed) return {};

  const errors = {};
  const groups = Object.fromEntries(ConnectGroup.all().map((group) => [group.id, group]));
  const coached = Object.values(groups).find(({ coach_id, active }) => active && coach_id === person.id);
  if (coached && !hasPosition_(person, 'coach')) errors.position = t_('problems.stillCoaches', { group: groupName_(coached) });
  if (coached && person.status !== 'active') errors.status = t_('problems.stillCoaches', { group: groupName_(coached) });

  // Someone who leaves is taken out of their CGs at the same time. See groupsToEnd_.
  const current = person.status === 'left' ? [] : GroupMembership.where({ person_id: person.id }).filter((membership) => isCurrent_(membership) && groups[membership.group_id]);
  current.forEach(({ role, group_id }) => {
    const group = groupName_(groups[group_id]);
    if (person.status !== 'active') errors.status = t_('problems.stillInGroup', { group });
    if (role === 'member' && person.type === 'kid' && person.class !== groups[group_id].class) errors.class = t_('problems.stillInGroup', { group });
    if (role === 'leader' && !hasPosition_(person, 'cg_leader')) errors.position = t_('problems.stillLeads', { group });
    // A tandem has to be a minister, and only ministers and Coaches can be in several CGs.
    if (role === 'tandem' && person.type !== 'minister') errors.name = t_('problems.stillTandem', { group });
  });
  if (person.type === 'adult' && (coached || current.length)) {
    errors.name = t_('problems.stillInGroup', { group: groupName_(coached || groups[current[0].group_id]) });
  }
  if (current.length > 1 && !canJoinSeveral_(person)) errors.position = t_('problems.inSeveralGroups');
  return errors;
}

/** The usual class for each grade. Only a suggestion for a new kid. */
function usualClass_(grade) {
  if (['preschool', 'nursery_1', 'nursery_2'].includes(grade)) return 'little_eagle';
  if (String(grade).startsWith('kindergarten')) return 'allstars';
  if (Number(grade) <= 3) return 'super_trooper';
  return Number(grade) <= 7 ? 'voltage' : null;
}

/** Full years between two days, such as '2015-03-12' and '2026-12-29'. */
function yearsBetween_(start, end) {
  const years = Number(end.slice(0, 4)) - Number(start.slice(0, 4));
  return end.slice(5) < start.slice(5) ? years - 1 : years;
}
