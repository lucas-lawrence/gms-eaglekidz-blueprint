/** One move of a kid to the next class, or from the last class to AOG, the youth group. */
const Graduation = defineModel_('Graduation', {
  columns: {
    person_id: { type: 'string', required: true, references: 'Person' },
    class: { type: 'string', required: true, choices: ['little_eagle', 'allstars', 'super_trooper', 'voltage'] },
    next_class: { type: 'string', required: true, choices: ['allstars', 'super_trooper', 'voltage', 'aog'] },
    graduated_on: { type: 'date', required: true },
    recorded_by_id: { type: 'string', references: 'User' },
  },
});

/** The class after this one, or 'aog' after the last one. */
function nextClass_(currentClass) {
  const { choices } = Person.columns.class;
  return choices[choices.indexOf(currentClass) + 1] || 'aog';
}

function canGraduate_(person) {
  return person.type === 'kid' && person.status === 'active' && Boolean(person.class);
}

/** Whether the school grade is usual for a later class. Only a suggestion, because a leader decides. */
function isReadyToGraduate_(person) {
  if (!canGraduate_(person) || !person.grade) return false;
  const { choices } = Person.columns.class;
  const usual = usualClass_(person.grade);
  return (usual ? choices.indexOf(usual) : choices.length) > choices.indexOf(person.class);
}

/**
 * The current CGs a kid leaves when graduating. A member leaves, because each CG
 * is for one class. A CG Leader can lead another class, so they only stop for AOG.
 */
function groupsToLeave_(person, memberships) {
  return memberships.filter((membership) => isCurrent_(membership) && membership.person_id === person.id
    && (membership.role === 'member' || nextClass_(person.class) === 'aog'));
}

/** Why a kid can't graduate yet, whatever the date is, or null. */
function graduationBlock_(person, groups, memberships) {
  if (person.type !== 'kid') return t_('problems.kidsOnly');
  if (person.status !== 'active') return t_('problems.personNotActive');
  if (!person.class) return t_('problems.noClass');
  if (nextClass_(person.class) !== 'aog') return null;

  const coached = groups.find(({ active, coach_id }) => active && coach_id === person.id);
  if (coached) return t_('problems.coachNeeded', { group: groupName_(coached) });
  const led = groupsToLeave_(person, memberships)
    .find(({ role, group_id }) => role === 'leader' && leadersOf_(group_id, memberships).length === 1);
  return led ? t_('problems.leaderNeeded', { group: groupName_(groups.find(({ id }) => id === led.group_id)) }) : null;
}

/** What is wrong with the date for this kid, or null. */
function graduationDateProblem_(person, date, leaving, graduations) {
  if (date > today_()) return t_('problems.future');
  if (date < person.born_on) return t_('problems.beforeBirth');
  if (leaving.some(({ started_on }) => date < started_on)) return t_('problems.beforeJoined');
  if (graduations.some(({ person_id, graduated_on }) => person_id === person.id && date < graduated_on)) return t_('problems.beforeGraduated');
  return null;
}

/** What changes on the person. A kid who goes to AOG keeps their last class. */
function graduatedAttributes_(person, date) {
  const next = nextClass_(person.class);
  return next === 'aog' ? { status: 'graduated', status_on: date } : { class: next };
}
