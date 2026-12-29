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
      dashboard: isLeader ? dashboard_(request.params.leader) : null,
    });
  },
};

/**
 * How the CGs are doing, for the CGs and people this visitor may see. `leaderId`
 * narrows it to one Coach, or to every Coach under a Team Leader or Pastor.
 */
function dashboard_(leaderId) {
  const { isAdmin, isCoach, unplaced } = access_();
  const everyone = Person.all();
  const byId = new Map(everyone.map((person) => [person.id, person]));
  const seen = ConnectGroup.all().filter(({ id, active }) => active && canSeeGroup_(id));
  const leaders = leadersToChoose_(seen, everyone);
  const leader = leaders.find(({ id }) => id === leaderId) || null;
  const groups = seen.filter(({ coach_id }) => !leader || leader.coaches.has(coach_id))
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));

  const current = GroupMembership.all().filter((membership) => isCurrent_(membership) && byId.has(membership.person_id));
  const serving = new Set(MinistryMembership.all().map(({ person_id }) => person_id));
  const rows = groups.map((group) => {
    const memberships = current.filter(({ group_id }) => group_id === group.id);
    const kids = memberships.map(({ person_id }) => byId.get(person_id)).filter(({ type }) => type === 'kid');
    const count = (rule) => kids.filter(rule).length;
    // LDP is hidden from CG Leaders and tandems on every page.
    const showsLdp = canEditGroup_(group.id);
    return {
      ...group,
      kids,
      // Everyone whose birthday matters to this CG.
      people: [...memberships.map(({ person_id }) => person_id), group.coach_id].filter((id) => byId.has(id)).map((id) => byId.get(id)),
      leader: memberships.filter(({ role }) => role === 'leader').map(({ person_id }) => byId.get(person_id).name).join(', '),
      coach: byId.has(group.coach_id) ? byId.get(group.coach_id).name : '',
      members: count((kid) => hasPosition_(kid, 'member')),
      msj: showsLdp ? count((kid) => kid.msj_1) : null,
      serving: showsLdp ? count(({ id }) => serving.has(id)) : null,
    };
  });

  const inGroup = new Set(current.map(({ person_id }) => person_id));
  // Kids without a CG belong to no Coach yet, so they are left out when one is chosen.
  const waiting = leader || !isCoach ? [] : everyone.filter((person) => (isAdmin
    ? person.type === 'kid' && person.status === 'active' && !inGroup.has(person.id) && !hasPosition_(person, 'coach')
    : unplaced.has(person.id)));
  const kids = uniqueById_(rows.flatMap((row) => row.kids));
  return {
    leaders,
    leader,
    rows,
    showsLdp: rows.some(({ msj }) => msj !== null),
    totals: { groups: rows.length, kids: kids.length, waiting: isCoach && !leader ? waiting.length : null },
    followUps: isCoach ? followUps_({ rows, kids, waiting }) : null,
    birthdays: birthdays_(uniqueById_([...rows.flatMap((row) => row.people), ...waiting]).filter(({ id }) => canSeePerson_(id))),
  };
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
    { label: t_('home.noGuardian'), items: people(all.filter(({ id }) => canSeeDetails_(id) && !hasGuardian.has(id))) },
    { label: t_('home.mayGraduate'), items: people(all.filter((kid) => isReadyToGraduate_(kid) && canEditPerson_(kid.id))), url: urlFor_('graduations') },
  ].filter(({ items }) => items.length);
}

/** Birthdays from today on, soonest first: [{ id, name, date, isKid, age }]. */
function birthdays_(people) {
  const today = today_();
  return people
    .filter(({ born_on, status }) => born_on && status === 'active')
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
