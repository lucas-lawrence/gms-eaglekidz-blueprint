/**
 * One person's time in one CG. Moving or changing a leader ends one row and
 * starts another, so past CGs and leaders are never lost.
 */
const GroupMembership = defineModel_('GroupMembership', {
  columns: {
    person_id: { type: 'string', required: true, references: 'Person' },
    group_id: { type: 'string', required: true, references: 'ConnectGroup' },
    role: { type: 'string', required: true, choices: ['member', 'leader', 'tandem'] },
    started_on: { type: 'date', required: true },
    ended_on: { type: 'date' },
  },

  validate(membership) {
    const others = GroupMembership.all().filter(({ id }) => id !== membership.id);
    return membershipProblems_(membership, others, Person.find(membership.person_id), ConnectGroup.find(membership.group_id));
  },
});

/** How many people can have a role in one CG at the same time. */
const GROUP_ROLE_LIMITS_ = { leader: 2, tandem: 1 };

function isCurrent_(membership) {
  return !membership.ended_on;
}

/** Ministers, and anyone who is a Coach or above, can be in more than one CG. */
function canJoinSeveral_(person) {
  return person.type === 'minister' || hasPosition_(person, 'coach');
}

/** The rules from docs/ministry.md. `others` is every other membership. */
function membershipProblems_(membership, others, person, group) {
  if (membership.started_on > today_()) return { started_on: t_('problems.future') };
  if (membership.ended_on > today_()) return { ended_on: t_('problems.future') };
  if (membership.ended_on && membership.ended_on < membership.started_on) return { ended_on: t_('problems.beforeJoined') };
  if (!isCurrent_(membership)) return {}; // Old rows stay as they were, whatever the person is now.

  if (!group.active) return { group_id: t_('problems.groupClosed') };
  if (person.type === 'adult') return { person_id: t_('problems.notForAdults') };
  if (person.status !== 'active') return { person_id: t_('problems.personNotActive') };
  if (membership.role === 'leader' && !hasPosition_(person, 'cg_leader')) return { person_id: t_('problems.needsLeader') };
  if (membership.role === 'tandem' && person.type !== 'minister') return { person_id: t_('problems.needsMinister') };
  if (membership.role === 'member' && person.type === 'kid' && person.class !== group.class) return { person_id: t_('problems.otherClass') };

  const current = others.filter(isCurrent_);
  const own = current.filter(({ person_id }) => person_id === person.id);
  if (own.some(({ group_id }) => group_id === group.id)) return { person_id: t_('problems.alreadyInGroup') };
  if (own.length && !canJoinSeveral_(person)) return { person_id: t_('problems.inAnotherGroup') };
  const sameRole = current.filter(({ group_id, role }) => group_id === group.id && role === membership.role);
  if (sameRole.length >= (GROUP_ROLE_LIMITS_[membership.role] || Infinity)) {
    return { role: t_(membership.role === 'leader' ? 'problems.leadersFull' : 'problems.roleTaken') };
  }
  return {};
}

/**
 * Works out which memberships end and start when someone joins a CG, and checks
 * them. Nothing is saved, so a mistake can't leave the change half done.
 *
 * `replacing` is the leader or tandem who makes room for this person. With
 * `keepAsMember`, they stay in the CG as a member.
 */
function planJoin_({ person, group, role, date, everyone, memberships, replacing = null, keepAsMember = false }) {
  const starting = [{ person_id: person.id, group_id: group.id, role, started_on: date, ended_on: null }];
  const ending = memberships.filter((own) => {
    if (!isCurrent_(own) || own.person_id !== person.id) return false;
    return own.group_id === group.id ? own.role !== role : !canJoinSeveral_(person);
  });
  if (replacing && replacing.person_id !== person.id) {
    ending.push(replacing);
    if (keepAsMember) starting.push({ ...starting[0], person_id: replacing.person_id, role: 'member' });
  }

  if (ending.some(({ started_on }) => date < started_on)) throw validationError_('GroupMembership', { started_on: t_('problems.beforeJoined') });
  const others = memberships.filter((membership) => !ending.includes(membership));
  const nameOf = (id) => everyone.find((someone) => someone.id === id).name;
  ending.forEach((membership) => {
    if (membership.role === 'leader' && !leadersOf_(membership.group_id, [...others, ...starting]).length) {
      throw lastLeaderError_(nameOf(membership.person_id), membership.group_id);
    }
  });
  starting.forEach((membership) => {
    const someone = everyone.find(({ id }) => id === membership.person_id);
    const errors = membershipProblems_(membership, others, someone, group);
    const [[column, problem] = []] = Object.entries(errors);
    if (!column) return;
    // A problem with the date belongs to its field. Others need the person's name.
    if (column === 'started_on') throw validationError_('GroupMembership', errors);
    throw namedError_('Refused', t_('memberships.refused', { name: column === 'group_id' ? groupName_(group) : someone.name, problem }));
  });
  return { ending, starting, memberships: [...others, ...starting] };
}

function savePlan_(plan, date) {
  savePlans_([plan], date);
}

function savePlans_(plans, date) {
  GroupMembership.updateAll(plans.flatMap(({ ending }) => ending).map(({ id }) => [id, { ended_on: date }]));
  GroupMembership.createAll(plans.flatMap(({ starting }) => starting));
}

function leadersOf_(groupId, memberships) {
  return memberships.filter((membership) => isCurrent_(membership) && membership.group_id === groupId && membership.role === 'leader');
}

/** Every open CG needs a leader, so the last one can't leave without a replacement. */
function lastLeaderError_(name, groupId) {
  return namedError_('Refused', t_('memberships.lastLeader', { name, group: groupName_(ConnectGroup.find(groupId)) }));
}
