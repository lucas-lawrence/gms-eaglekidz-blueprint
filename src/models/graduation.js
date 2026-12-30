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
  const grade = currentGrade_(person);
  if (!canGraduate_(person) || !grade) return false;
  const { choices } = Person.columns.class;
  const usual = usualClass_(grade);
  return (usual ? choices.indexOf(usual) : choices.length) > choices.indexOf(person.class);
}

/** The current CGs a kid leaves when graduating: those they are a member of, because each CG is for one class. */
function groupsToLeave_(person, memberships) {
  return memberships.filter((membership) => isCurrent_(membership) && membership.person_id === person.id && membership.role === 'member');
}

/**
 * The CGs where someone has to decide who leads or coaches next. A kid who goes
 * to AOG can only keep a CG as a minister. In the next class they can keep it as
 * they are, and a kid who coaches just continues.
 */
function placesToDecide_(person, groups, memberships) {
  const led = memberships
    .filter((membership) => isCurrent_(membership) && membership.person_id === person.id && membership.role === 'leader')
    .map((membership) => {
      const group = groups.find(({ id }) => id === membership.group_id);
      const others = leadersOf_(group.id, memberships).filter(({ person_id }) => person_id !== person.id);
      return { field: `leader:${group.id}`, role: 'leader', group, membership, others: others.map(({ person_id }) => person_id) };
    });
  if (nextClass_(person.class) !== 'aog') return led;
  const coached = groups.filter(({ active, coach_id }) => active && coach_id === person.id);
  return [...led, ...coached.map((group) => ({ field: `coach:${group.id}`, role: 'coach', group, others: [] }))];
}

/** Why a kid can't graduate, or null. */
function graduationBlock_(person) {
  if (person.type !== 'kid') return t_('problems.kidsOnly');
  if (person.status !== 'active') return t_('problems.personNotActive');
  return person.class ? null : t_('problems.noClass');
}

/** What is wrong with the date for this kid, or null. */
function graduationDateProblem_(person, date, leaving, graduations) {
  if (date > today_()) return t_('problems.future');
  if (date < person.born_on) return t_('problems.beforeBirth');
  if (leaving.some(({ started_on }) => date < started_on)) return t_('problems.beforeJoined');
  if (graduations.some(({ person_id, graduated_on }) => person_id === person.id && date < graduated_on)) return t_('problems.beforeGraduated');
  return null;
}

/**
 * What changes on the person. A kid who goes to AOG keeps their last class. If
 * they keep a CG, they become a minister, who has no class, grade or school.
 */
function graduatedAttributes_(person, date, isMinister) {
  const next = nextClass_(person.class);
  if (next !== 'aog') return { class: next };
  return isMinister ? { type: 'minister', class: null, grade: null, grade_on: null, school_id: null } : { status: 'graduated', status_on: date };
}
