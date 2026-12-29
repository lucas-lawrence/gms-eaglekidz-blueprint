/**
 * Who sees and changes what, apart from the `admin` role, which can do everything.
 *
 * An account is linked to a person by User.person_id. What that person leads or
 * coaches now decides the rest, so access follows when a CG changes hands:
 *
 * - A Coach or above sees and changes the CGs they coach, and the people in them.
 * - A Team Leader or Pastor also has the CGs of every Coach under them.
 *   They also see kids without a CG, with fewer details, to add them to their own.
 * - A CG Leader or tandem sees their own CG, with fewer details and no changes.
 *   On the home page, a CG Leader also sees who in it is ready for the next step.
 *
 * Every page and form has to ask one of the functions below. Hiding a link is not enough.
 */
function access_() {
  if (!currentRequest_.access) currentRequest_.access = workOutAccess_(currentRequest_.user);
  return currentRequest_.access;
}

/** Call this after saving, before asking what someone can still see. */
function refreshAccess_() {
  currentRequest_.access = null;
}

function workOutAccess_(user) {
  const nothing = { isAdmin: false, isCoach: false, isLeader: false, person: null };
  if (!user) return nothing;
  if (user.role === 'admin') return { ...nothing, isAdmin: true, isCoach: true, isLeader: true };

  const everyone = Person.all();
  const byId = new Map(everyone.map((person) => [person.id, person]));
  const me = byId.get(user.person_id);
  if (!me || me.status !== 'active' || me.type === 'adult') return nothing;

  const isCoach = hasPosition_(me, 'coach');
  const coaches = isCoach ? coachesUnder_(me, everyone) : new Set();
  const current = GroupMembership.all().filter(isCurrent_);
  const groups = ConnectGroup.all();
  const coached = new Set(groups.filter(({ coach_id }) => coaches.has(coach_id)).map(({ id }) => id));
  const led = new Set(current
    .filter(({ person_id, role }) => person_id === me.id && role !== 'member').map(({ group_id }) => group_id));
  const leads = new Set(current
    .filter(({ person_id, role }) => person_id === me.id && role === 'leader').map(({ group_id }) => group_id));
  const inGroup = new Set(current.map(({ person_id }) => person_id));
  const unplaced = everyone.filter((person) => isCoach && person.type === 'kid' && person.status === 'active'
    && !inGroup.has(person.id) && !hasPosition_(person, 'coach') && person.id !== me.id).map(({ id }) => id);
  const peopleIn = (ids) => current.filter(({ group_id }) => ids.has(group_id)).map(({ person_id }) => person_id);

  const mine = new Set([me.id, ...coaches, ...peopleIn(coached)]);
  const isBelowMe = ({ position }) => POSITIONS_.indexOf(position) < POSITIONS_.indexOf(me.position);
  const editable = new Set([...mine].filter((id) => id !== me.id && byId.has(id) && isBelowMe(byId.get(id))));
  // Their own page is the short version, because its notes may be about them.
  const full = new Set([...mine].filter((id) => id !== me.id));
  const brief = new Set([me.id, ...unplaced, ...peopleIn(led), ...groups.filter(({ id }) => led.has(id)).map(({ coach_id }) => coach_id)]);
  // Homes shown on the short version: the kids' and their own, but not the Coach's or a tandem's.
  const homes = new Set([me.id, ...[...unplaced, ...peopleIn(led)].filter((id) => byId.has(id) && byId.get(id).type === 'kid')]);
  // Parents come with their kid. A guardian who is a minister has a record of their own to protect.
  Guardianship.all().filter(({ kid_id }) => full.has(kid_id)).forEach(({ kid_id, guardian_id }) => {
    const guardian = byId.get(guardian_id);
    if (!guardian) return;
    if (guardian.type !== 'adult') {
      brief.add(guardian_id);
      return;
    }
    full.add(guardian_id);
    if (editable.has(kid_id)) editable.add(guardian_id);
  });
  return { ...nothing, isCoach, isLeader: isCoach || led.size > 0, person: me, coaches, coached, led, leads, mine, unplaced: new Set(unplaced), editable, full, brief, homes };
}

/** A Coach, and every Coach or above who follows them, or follows someone who does. Returns their ids. */
function coachesUnder_(leader, everyone) {
  const found = new Set([leader.id]);
  let isGrowing = true;
  while (isGrowing) {
    const more = everyone.filter((person) => !found.has(person.id) && found.has(person.followed_up_by_id)
      && person.status === 'active' && hasPosition_(person, 'coach'));
    more.forEach(({ id }) => found.add(id));
    isGrowing = more.length > 0;
  }
  return found;
}

function canSeeGroup_(id) {
  const { isAdmin, coached, led } = access_();
  return isAdmin || Boolean(coached && (coached.has(id) || led.has(id)));
}

function canEditGroup_(id) {
  const { isAdmin, coached } = access_();
  return isAdmin || Boolean(coached && coached.has(id));
}

function canSeePerson_(id) {
  const { isAdmin, full, brief } = access_();
  return isAdmin || Boolean(full && (full.has(id) || brief.has(id)));
}

/** Whether they see everything on someone's page. If not, it leaves out the guardians, NIJ and notes. */
function canSeeDetails_(id) {
  const { isAdmin, full } = access_();
  return isAdmin || Boolean(full && full.has(id));
}

/** Whether they see who in a CG can take the next step, such as MSJ 1. A tandem doesn't. */
function canSeeNextSteps_(groupId) {
  const { isAdmin, coached, leads } = access_();
  return isAdmin || Boolean(coached && (coached.has(groupId) || leads.has(groupId)));
}

/** Whether they see where someone lives. */
function canSeeHome_(id) {
  const { homes } = access_();
  return canSeeDetails_(id) || Boolean(homes && homes.has(id));
}

/** People in a lower position only, so nobody can raise themselves or change their own leader. */
function canEditPerson_(id) {
  const { isAdmin, editable } = access_();
  return isAdmin || Boolean(editable && editable.has(id));
}

/** Whether they may put someone in a CG or make them its leader, themselves included. */
function canPlacePerson_(id) {
  const { isAdmin, mine, unplaced } = access_();
  return isAdmin || Boolean(mine && (mine.has(id) || unplaced.has(id)));
}

/** A kid without a CG can only be added to a CG they coach. Their own people can also move to another Coach. */
function canMoveInto_(personId, groupId) {
  const { isAdmin, mine } = access_();
  return isAdmin || Boolean(mine && mine.has(personId)) || (canPlacePerson_(personId) && canEditGroup_(groupId));
}

/** Whether they may make someone the coach of a CG: themselves or a Coach under them. */
function canChooseCoach_(id) {
  const { isAdmin, coaches } = access_();
  return isAdmin || Boolean(coaches && coaches.has(id));
}

/** Whether they may give someone this position. It has to be below their own. */
function canGivePosition_(position) {
  const { isAdmin, person } = access_();
  return isAdmin || Boolean(person && POSITIONS_.indexOf(position) < POSITIONS_.indexOf(person.position));
}

/** Whether they may use an address: the church's places, their own home, and homes of people they see in full. */
function canUseAddress_(address, people) {
  const { isAdmin, person } = access_();
  return isAdmin || address.place_type !== 'home' || (person && person.address_id === address.id)
    || people.some(({ id, address_id }) => address_id === address.id && canSeeDetails_(id));
}

/** For a form: stops with the same message as for a record that doesn't exist. */
function requireAccess_(isAllowed) {
  if (!isAllowed) throw namedError_('RecordNotFound', 'Not found, or not theirs to change.');
}
