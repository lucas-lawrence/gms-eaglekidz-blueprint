/** How many days ahead the dashboard shows birthdays. */
const BIRTHDAY_DAYS_ = 30;

/** The titles people use for leaders, from highest to lowest. They have their own text in `home.titles`. */
const LEADER_TITLES_ = ['pastor', 'team_leader', 'coach'];

const HomeController = {
  index(request) {
    const { isLeader } = access_();
    return render_('home/index', {
      title: t_('menu.home'),
      user: request.user,
      dashboard: isLeader ? dashboard_(request.params) : null,
    });
  },
};

/**
 * How the CGs are doing, for the CGs and people this visitor may see. `leader`
 * narrows it to one Coach, or to every Coach under a Team Leader or Pastor, and
 * `group` to one CG. Both are ids from the address, so others are ignored.
 */
function dashboard_(params) {
  const { isAdmin, isCoach, unplaced } = access_();
  const everyone = Person.all();
  const byId = new Map(everyone.map((person) => [person.id, person]));
  const multiplications = Multiplication.all();
  const seen = ConnectGroup.all().filter(({ id, active }) => active && canSeeGroup_(id));
  const leaders = leadersToChoose_(seen, everyone);
  const leader = leaders.find(({ id }) => id === params.leader) || null;
  const under = seen.filter(({ coach_id }) => !leader || leader.coaches.has(coach_id))
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  const groupChoices = under.length > 1 ? under : [];
  const group = groupChoices.find(({ id }) => id === params.group) || null;

  const current = GroupMembership.all().filter((membership) => isCurrent_(membership) && byId.has(membership.person_id));
  const rows = (group ? [group] : under).map((record) => {
    const memberships = current.filter(({ group_id }) => group_id === record.id);
    // A tandem supports the leader, so they are not one of the CG's people.
    const places = memberships.filter(({ role }) => role !== 'tandem').map(({ person_id, role }) => ({ person: byId.get(person_id), role }));
    return {
      ...record,
      places,
      count: countPositions_(places),
      health: groupHealth_(record, multiplications),
      ready: readyToMultiply_(places),
      leader: places.filter(({ role }) => role === 'leader').map(({ person }) => person.name).join(', '),
      coach: byId.has(record.coach_id) ? byId.get(record.coach_id).name : '',
      // Everyone whose birthday matters to this CG.
      everyone: [...memberships.map(({ person_id }) => person_id), record.coach_id].filter((id) => byId.has(id)).map((id) => byId.get(id)),
    };
  });

  const inGroup = new Set(current.map(({ person_id }) => person_id));
  const isNarrowed = Boolean(leader || group);
  // Kids without a CG belong to no Coach yet, so they are left out when one is chosen.
  const waiting = isNarrowed || !isCoach ? [] : everyone.filter((person) => (isAdmin
    ? person.type === 'kid' && person.status === 'active' && !inGroup.has(person.id) && !hasPosition_(person, 'coach')
    : unplaced.has(person.id)));
  const kids = uniqueById_(rows.flatMap(({ places }) => places.map(({ person }) => person))).filter(({ type }) => type === 'kid');
  return {
    leaders,
    leader,
    groupChoices,
    group,
    rows,
    count: countPositions_(rows.flatMap(({ places }) => places)),
    // Null when it isn't counted, which is different from nobody waiting.
    waiting: isNarrowed || !isCoach ? null : waiting.length,
    healthy: rows.filter(({ health }) => health.status === 'healthy').length,
    nextSteps: isCoach || rows.some(({ id }) => canSeeNextSteps_(id)) ? nextSteps_([...kids, ...waiting], rows) : null,
    followUps: isCoach ? followUps_({ rows, kids, waiting }) : null,
    // An admin sees everyone, so ministers without a CG are not forgotten.
    birthdays: birthdays_(isAdmin && !isNarrowed ? everyone
      : uniqueById_([...rows.flatMap((row) => row.everyone), ...waiting]).filter(({ id }) => canSeePerson_(id))),
  };
}

/**
 * Counts people by position, each person once. Whoever leads a CG counts as a CG
 * Leader, even a Coach. `ratio` is how many Members and Simpatisan there are for
 * each Sponsor or Sponsor-to-be, or null without any Sponsors.
 */
function countPositions_(places) {
  const leading = new Set(places.filter(({ role }) => role === 'leader').map(({ person }) => person.id));
  const count = { cg_leader: 0, sponsor: 0, sponsor_to_be: 0, member: 0, simpatisan: 0 };
  const people = uniqueById_(places.map(({ person }) => person));
  people.forEach((person) => {
    count[leading.has(person.id) || hasPosition_(person, 'cg_leader') ? 'cg_leader' : person.position] += 1;
  });
  const sponsors = count.sponsor + count.sponsor_to_be;
  return { ...count, total: people.length, ratio: sponsors ? Math.round((count.member + count.simpatisan) / sponsors) : null };
}

/**
 * Kids who can take their next step: [{ key, people: [{ id, name, group, ... }] }].
 * The ages are in docs/ministry.md. Kids seen only in short are left out, because
 * their courses and baptism are hidden, unless this visitor leads their CG. A CG
 * Leader sees whether a kid has a NIJ, but not the number.
 */
function nextSteps_(kids, rows) {
  const today = today_();
  const groups = {};
  const own = new Set(rows.filter(({ id }) => canSeeNextSteps_(id)).flatMap(({ places }) => places.map(({ person }) => person.id)));
  rows.forEach((row) => row.places.forEach(({ person }) => {
    (groups[person.id] = groups[person.id] || []).push(groupName_(row));
  }));
  const people = kids.filter(({ id }) => canSeeDetails_(id) || own.has(id)).sort(byName_).map((kid) => ({
    ...kid,
    nij: kid.nij && !canSeeDetails_(kid.id) ? t_('home.hasNij') : kid.nij,
    group: (groups[kid.id] || []).join(', '),
    age: kid.born_on ? yearsBetween_(kid.born_on, today) : null,
  }));
  return [
    { key: 'msj', people: people.filter((kid) => !kid.msj_1 && isAged_(kid, 10 * 12 + 6, today)) },
    { key: 'cgt', people: people.filter((kid) => kid.msj_1 && !kid.cgt_1) },
    { key: 'sponsor', people: people.filter(({ position }) => position === 'sponsor_to_be') },
    { key: 'baptism', people: people.filter((kid) => !kid.water_baptised && isAged_(kid, 12 * 12, today)) },
  ];
}

/** Whether someone is at least this many months old. */
function isAged_({ born_on }, months, today) {
  return Boolean(born_on) && addMonths_(born_on, months) <= today;
}

/** '1 : 3', for one Sponsor with three people to follow up. */
function ratioText_(ratio) {
  return ratio === null ? '–' : `1 : ${ratio}`;
}

/** The Coaches, Team Leaders and Pastors this visitor can choose, who have a CG on the dashboard. */
function leadersToChoose_(groups, everyone) {
  const { isAdmin, coaches } = access_();
  const leaders = everyone
    .filter(({ id, position, status }) => LEADER_TITLES_.includes(position) && status === 'active' && (isAdmin || coaches.has(id)))
    .map((person) => ({
      id: person.id,
      position: person.position,
      label: t_(`home.titles.${person.position}`, { name: person.name }),
      coaches: coachesUnder_(person, everyone),
    }))
    .filter(({ coaches: under }) => groups.some(({ coach_id }) => under.has(coach_id)))
    .sort((a, b) => LEADER_TITLES_.indexOf(a.position) - LEADER_TITLES_.indexOf(b.position) || a.label.localeCompare(b.label));
  return leaders.length > 1 ? leaders : [];
}

/** What needs someone's attention: [{ label, items: [{ label, url }], url }], without the empty ones. */
function followUps_({ rows, kids, waiting }) {
  const hasGuardian = new Set(Guardianship.all().map(({ kid_id }) => kid_id));
  const people = (list) => list.slice().sort(byName_).map(({ id, name }) => ({ label: name, url: urlFor_('people/show', { id }) }));
  const groups = (list) => list.map((group) => ({ label: groupName_(group), url: urlFor_('groups/show', { id: group.id }) }));
  const all = uniqueById_([...kids, ...waiting]);
  return [
    { label: t_('groups.kidsWithout'), items: people(waiting), url: urlFor_('people', { view: 'unplaced' }) },
    { label: t_('home.noLeader'), items: groups(rows.filter(({ leader }) => !leader)) },
    { label: t_('home.noCoach'), items: groups(rows.filter(({ coach }) => !coach)) },
    { label: t_('home.toMultiply'), items: groups(rows.filter(({ health }) => health.status === 'due')) },
    { label: t_('home.readyToMultiply', { count: APP.multiplyAtPeople }), items: groups(rows.filter(({ ready }) => ready)) },
    { label: t_('home.noStart'), items: groups(rows.filter(({ health }) => health.status === 'unknown')) },
    { label: t_('home.noGuardian'), items: people(all.filter(({ id }) => canSeeDetails_(id) && !hasGuardian.has(id))) },
    { label: t_('home.mayGraduate'), items: people(all.filter((kid) => isReadyToGraduate_(kid) && canEditPerson_(kid.id))), url: urlFor_('graduations') },
  ].filter(({ items }) => items.length);
}

/** Birthdays from today on, soonest first: [{ id, name, date, isKid, age }]. */
function birthdays_(people) {
  const today = today_();
  return people
    .filter(({ type, born_on, status }) => type !== 'adult' && born_on && status === 'active')
    .map(({ id, name, type, born_on }) => {
      const date = nextBirthday_(born_on, today);
      return { id, name, date, isKid: type === 'kid', age: Number(date.slice(0, 4)) - Number(born_on.slice(0, 4)) };
    })
    .filter(({ date, age }) => age > 0 && daysBetween_(today, date) < BIRTHDAY_DAYS_)
    .sort((a, b) => a.date.localeCompare(b.date) || byName_(a, b));
}

/** The first birthday on or after a day. Someone born on 29 February has it on the 28th in other years. */
function nextBirthday_(bornOn, today) {
  const inYear = (year) => {
    const isLeap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    return `${year}-${bornOn.slice(5) === '02-29' && !isLeap ? '02-28' : bornOn.slice(5)}`;
  };
  const year = Number(today.slice(0, 4));
  return inYear(year) >= today ? inYear(year) : inYear(year + 1);
}

function daysBetween_(start, end) {
  return (Date.parse(end) - Date.parse(start)) / 86400000;
}

function uniqueById_(records) {
  return Array.from(new Map(records.map((record) => [record.id, record])).values());
}
