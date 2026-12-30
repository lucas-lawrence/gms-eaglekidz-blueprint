/** Where the ids of the example records are kept, so that only those are removed again. */
const EXAMPLE_DATA_KEY_ = 'example-data';

/** The page to add made-up records, and to remove them again. Only for admins. */
const ExampleDataController = {
  index() {
    return render_('example_data/index', { title: t_('exampleData.title'), isAdded: Boolean(exampleIds_()) });
  },

  add() {
    return withLock_(() => {
      if (exampleIds_()) throw namedError_('Refused', t_('exampleData.already'));
      addExampleData_();
      refreshAccess_();
      return { message: t_('exampleData.added'), links: [{ label: t_('common.goHome'), url: urlFor_('home') }, { label: t_('people.back'), url: urlFor_('people') }] };
    });
  },

  remove() {
    return withLock_(() => {
      const ids = exampleIds_();
      if (!ids) throw namedError_('Refused', t_('exampleData.none'));
      removeExampleData_(ids);
      PropertiesService.getScriptProperties().deleteProperty(EXAMPLE_DATA_KEY_);
      refreshAccess_();
      return { message: t_('exampleData.removed'), links: [{ label: t_('common.goHome'), url: urlFor_('home') }] };
    });
  },
};

/** { Person: [ids], ConnectGroup: [ids], School: [ids], Address: [ids] }, or null without example data. */
function exampleIds_() {
  return readJson_(PropertiesService.getScriptProperties().getProperty(EXAMPLE_DATA_KEY_));
}

function addExampleData_() {
  const today = today_();
  const { leaders, groups, waiting, girls, boys, families, parents, schools } = EXAMPLE_DATA;
  const notes = t_('exampleData.note');
  const ago = (months, days = 0) => shiftDays_(addMonths_(today, -months), -days);
  // Saved after every step, so that a run that stops halfway can still be removed.
  const ids = { Person: [], ConnectGroup: [], School: [], Address: [] };
  const addAll = (model, list) => {
    const records = model.createAll(list);
    ids[model.name].push(...records.map(({ id }) => id));
    PropertiesService.getScriptProperties().setProperty(EXAMPLE_DATA_KEY_, JSON.stringify(ids));
    return records;
  };
  let phones = 100;
  const nextPhone = () => `+1202555${String(phones++).padStart(4, '0')}`;
  // Someone whose next birthday is `days` from now, when they turn `age`.
  const bornOn = (age, days) => addMonths_(shiftDays_(today, days), -12 * age);

  // Places and schools
  const areas = Object.keys(knownAreas_(APP.country));
  const areaFor = (index) => (areas.length ? areas[(index * 5) % areas.length] : 'Example Town');
  const [office, ...homes] = addAll(Address, [
    addressAttributes_({ name: 'Example church office', place_type: 'church_office', country: APP.country, area: areaFor(1), notes }),
    ...families.map((family, index) => addressAttributes_({ name: t_('addresses.home', { name: family }), place_type: 'home', country: APP.country, area: areaFor(index), notes })),
  ]);
  const schoolIds = {};
  const missing = Array.from(new Set(Object.values(schools))).filter((name) => {
    const school = findSchool_(name);
    if (school) schoolIds[name] = school.id;
    return !school;
  });
  addAll(School, missing.map((name) => ({ name, notes }))).forEach(({ id, name }) => { schoolIds[name] = id; });

  // Ministers, one level at a time, because a leader has to exist first
  const byKey = {};
  const levels = ['pastor', 'team_leader', 'coach', 'cg_leader', 'sponsor'];
  levels.forEach((position) => {
    const level = leaders.filter((leader) => leader.position === position);
    addAll(Person, level.map(({ name, gender, leader }, index) => ({
      name, gender, position, notes, type: 'minister', born_on: bornOn(24 + index * 3, 11 + index * 47),
      whatsapp: nextPhone(), followed_up_by_id: leader ? byKey[leader].id : null,
      water_baptised: true, holy_spirit_baptised: true, msj_1: true, msj_2: true, msj_3: true, cgt_1: true,
    }))).forEach((person, index) => { byKey[level[index].key] = person; });
  });

  // CGs
  const byGroup = {};
  groups.forEach((group) => {
    const code = nextGroupCode_(group.class);
    [byGroup[group.key]] = addAll(ConnectGroup, [{
      code, class: group.class, coach_id: byKey[group.coach].id, address_id: group.online ? null : office.id, online: Boolean(group.online),
      meeting_day: group.day, meeting_time: group.time, started_on: group.started ? ago(group.started) : null, notes,
    }]);
  });
  Multiplication.createAll(groups.flatMap(({ key, from, started, multiplied }) => [
    ...(from ? [{ group_id: byGroup[from].id, new_group_id: byGroup[key].id, multiplied_on: ago(started) }] : []),
    ...(multiplied ? [{ group_id: byGroup[key].id, multiplied_on: ago(multiplied) }] : []),
  ]));

  // Kids
  let count = 0;
  const makeKid = (groupClass, position) => {
    const index = count++;
    const isGirl = index % 2 === 0;
    const family = index % families.length;
    const names = isGirl ? girls : boys;
    const [youngest, ages] = { little_eagle: [4, 1], allstars: [6, 1], super_trooper: [7, 3], voltage: [10, 4] }[groupClass];
    const age = youngest + (index % ages);
    const grade = { little_eagle: 'preschool', allstars: 'kindergarten_2' }[groupClass] || String(age - 6);
    const rank = POSITIONS_.indexOf(position);
    const passes = (minimum) => rank >= POSITIONS_.indexOf(minimum);
    const isOlder = groupClass === 'voltage';
    return {
      family,
      attributes: {
        name: `${names[Math.floor(index / 2) % names.length]} ${families[family]}`, type: 'kid', gender: isGirl ? 'female' : 'male', notes,
        born_on: bornOn(age + 1, (index * 23) % 365), class: groupClass, grade, position,
        school_id: schoolIds[schools[groupClass]], address_id: homes[family].id,
        nij: passes('member') && index % 3 ? `EXAMPLE-${String(index).padStart(3, '0')}` : null,
        msj_1: isOlder && (passes('sponsor') || index % 3 === 0), msj_2: passes('sponsor'),
        cgt_1: passes('sponsor'), cgt_2: passes('cg_leader'),
        water_baptised: isOlder && (passes('sponsor') || index % 4 === 0), holy_spirit_baptised: passes('sponsor'),
      },
    };
  };
  const positions = {
    voltage: ['sponsor', 'sponsor_to_be', 'member', 'simpatisan', 'member', 'simpatisan', 'member', 'simpatisan'],
    super_trooper: ['sponsor_to_be', 'member', 'simpatisan', 'member', 'member', 'simpatisan'],
    allstars: ['member', 'simpatisan', 'simpatisan', 'member', 'simpatisan'],
  };
  const kids = groups.flatMap((group) => Array.from({ length: group.kids }, (_, index) => {
    const leads = Boolean(group.kidLeader) && index === 0;
    const own = index - (group.kidLeader ? 1 : 0);
    return { group, leads, ...makeKid(group.class, leads ? 'cg_leader' : positions[group.class][own % positions[group.class].length]) };
  }));
  // Kids who lead come first, then Sponsors, then everyone they follow up.
  const heads = {};
  const sponsors = {};
  const addKids = (list, leaderOf) => {
    addAll(Person, list.map((kid) => ({ ...kid.attributes, followed_up_by_id: leaderOf(kid) }))).forEach(({ id }, index) => { list[index].id = id; });
  };
  const headOf = ({ group }) => (group.kidLeader ? heads[group.key] : byKey[group.leaders[0]].id);
  const leading = kids.filter(({ leads }) => leads);
  addKids(leading, ({ group }) => byKey[group.coach].id);
  leading.forEach(({ group, id }) => { heads[group.key] = id; });
  const sponsoring = kids.filter(({ attributes }) => attributes.position === 'sponsor');
  addKids(sponsoring, headOf);
  sponsoring.forEach(({ group, id }) => { sponsors[group.key] = id; });
  addKids(kids.filter(({ id }) => !id), (kid) => (kid.attributes.position === 'simpatisan' && sponsors[kid.group.key]) || headOf(kid));
  const unplaced = waiting.map((groupClass) => makeKid(groupClass, 'simpatisan'));
  addKids(unplaced, () => null);

  // Who is in which CG. The kids of a CG that came from another one were there first.
  const since = ({ started = 12 }) => Math.min(started, 12);
  const memberships = [
    ...groups.flatMap((group) => (group.leaders || []).map((key) => ({ person_id: byKey[key].id, group_id: byGroup[group.key].id, role: 'leader', started_on: ago(since(group)) }))),
    ...groups.filter(({ tandem }) => tandem).map((group) => ({ person_id: byKey[group.tandem].id, group_id: byGroup[group.key].id, role: 'tandem', started_on: ago(since(group)) })),
    ...kids.flatMap(({ id, group, leads, attributes }) => {
      const isNew = attributes.position === 'simpatisan';
      const now = { person_id: id, group_id: byGroup[group.key].id, role: leads ? 'leader' : 'member', started_on: ago(isNew ? 1 : since(group)) };
      const before = group.from && !isNew ? [{ person_id: id, group_id: byGroup[group.from].id, role: 'member', started_on: ago(14), ended_on: now.started_on }] : [];
      return [...before, now];
    }),
  ];
  GroupMembership.createAll(memberships);
  Graduation.createAll(kids.filter(({ group }) => group.key === 'd').slice(0, 3)
    .map(({ id }) => ({ person_id: id, class: 'allstars', next_class: 'super_trooper', graduated_on: ago(14) })));

  // Guardians: one for most families, so the home page has a few kids without one.
  const mothers = addAll(Person, parents.map((name, index) => ({
    name: `${name} ${families[index]}`, type: 'adult', gender: index % 2 ? 'male' : 'female', whatsapp: nextPhone(), address_id: homes[index].id, notes,
  })));
  Guardianship.createAll([...kids, ...unplaced].filter(({ family }) => mothers[family]).map(({ id, family }) => ({
    kid_id: id, guardian_id: mothers[family].id, relationship: family % 2 ? 'father' : 'mother', main: true,
  })));

  // Ministries
  const open = Ministry.all().filter(({ active }) => active);
  const forKids = open.filter(({ ministers_only }) => !ministers_only);
  const serve = (people, ministries) => (ministries.length ? people.map((person_id, index) => ({ person_id, ministry_id: ministries[index % ministries.length].id })) : []);
  MinistryMembership.createAll([
    ...serve(leaders.map(({ key }) => byKey[key].id), [...open].reverse()),
    ...serve(kids.filter(({ group }, index) => group.class === 'voltage' && index % 2 === 0).map(({ id }) => id), forKids),
  ]);
}

/**
 * Removes the example records and everything that only belongs to them, such as
 * memberships. Real records stay. If one points to an example person or CG, that
 * link is emptied. Schools and addresses that real people use stay too.
 */
function removeExampleData_(ids) {
  const models = { ConnectGroup, Person, School, Address };
  const gone = Object.fromEntries(Object.keys(models).map((name) => {
    const known = new Set(ids[name] || []);
    return [name, new Set(models[name].all().map(({ id }) => id).filter((id) => known.has(id)))];
  }));
  const isGone = (model, id) => hasOwn_(gone, model.name) && gone[model.name].has(id);
  const links = Object.values(MODELS_).flatMap((model) => Object.entries(model.columns)
    .filter(([, { references }]) => references && hasOwn_(gone, references))
    .map(([column, { references, required }]) => ({ model, column, references, required })));

  links.filter(({ references }) => references === 'School' || references === 'Address').forEach(({ model, column, references }) => {
    model.all().filter(({ id }) => !isGone(model, id)).forEach((record) => gone[references].delete(record[column]));
  });

  const pointsToGone = ({ column, references }, record) => gone[references].has(record[column]);
  const own = (link) => link.model.all().filter((record) => !isGone(link.model, record.id) && pointsToGone(link, record));
  links.filter(({ required }) => required).forEach((link) => link.model.deleteAll(own(link).map(({ id }) => id)));
  links.filter(({ required }) => !required).forEach((link) => link.model.updateAll(own(link).map(({ id }) => [id, { [link.column]: null }])));
  Object.entries(models).forEach(([name, model]) => model.deleteAll(Array.from(gone[name])));
}
