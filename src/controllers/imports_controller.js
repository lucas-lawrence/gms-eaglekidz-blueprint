/**
 * Adds many ministers, or kids with their parents, from rows copied out of a
 * spreadsheet. The first time the form is sent, it only checks the rows and shows
 * what would happen. Nothing is saved until the visitor confirms.
 *
 * What the columns mean is worked out in imports/headings.js, the cells are read in
 * imports/cells.js and imports/parents.js, and imports/duplicates.js finds people
 * who are already in the app.
 */
const ImportsController = {
  index(request) {
    const type = importType_(request.params.type);
    if (!type) return render_('imports/choose_type', { title: t_('imports.title') });
    return render_('imports/index', {
      title: t_(`imports.titles.${type}`),
      type,
      ministries: Ministry.all().filter(({ active }) => active).map(({ name }) => name),
      relationships: choicesFor_(Guardianship, 'relationship'),
      positions: choicesFor_(Person, 'position'),
      classes: choicesFor_(Person, 'class'),
      statuses: choicesFor_(Person, 'status'),
    });
  },

  run(request) {
    const { params } = request;
    const type = importType_(params.type);
    if (!type) throw namedError_('Refused', t_('people.chooseType'));
    if (params.step !== 'save') return importPreview_(importPlan_(type, params), type);

    return withLock_(() => {
      // Everything is checked again, because the page or the Sheet may have changed since.
      const plan = importPlan_(type, params);
      const adding = plan.people.filter(isReadyToAdd_);
      const updating = plan.people.filter(({ changes }) => changes);
      const count = adding.length + updating.length;
      if (!count || String(count) !== String(params.expected)) throw namedError_('Refused', t_('imports.changed'));
      return type === 'kid' ? saveKids_(adding, plan.parents) : saveMinisters_(adding, updating);
    });
  },
};

function importType_(type) {
  return ['kid', 'minister'].includes(type) ? type : '';
}

function isReadyToAdd_({ isExisting, problems }) {
  return !isExisting && !problems.length;
}

/**
 * Reads the pasted rows. Returns:
 * - people: { line, name, attributes, ministries, problems, checks, isExisting, lookalike, match }
 *   for each row. `match` is what the visitor can choose for a lookalike. `known` is the
 *   minister who is already here, and `changes` is their new class or status, or null. `problems` stop someone from being added, and `checks` don't. Kids also
 *   have `school`, `home` and `parents`.
 * - parents: one record for each parent, by key. See joinParents_.
 * - columns: what each heading was taken for.
 */
function importPlan_(type, params) {
  const refuse = (problem) => validationError_('Import', { rows: t_(problem) });
  const rows = splitRows_(params.rows);
  if (!rows.length) throw refuse('imports.noRows');
  const ministries = Ministry.all().filter(({ active }) => active);
  const { index, columns } = findHeadings_(rows.map(({ cells }) => cells), type, ministries, params);
  const headings = rows[index].cells.map(tidyName_);
  const lines = rows.slice(index + 1);
  if (!lines.length) throw refuse('imports.noRows');
  if (lines.length > 500) throw refuse('imports.tooMany');
  // Without its heading, a column's values could end up under the wrong one.
  if (lines.some(({ cells }) => cells.slice(headings.length).some((cell) => cell.trim()))) throw refuse('imports.moreColumns');

  const plan = { headings, columns, parents: {}, people: [] };
  if (!columns.some((column) => column && column.key === 'name')) return plan;

  const everyone = Person.all();
  const days = type === 'kid' ? gradeDays_(headings, columns, lines.map(({ cells }) => cells)) : [];
  plan.people = lines.map(({ line, cells }, number) => {
    const chosen = type === 'minister' ? { class: params[`class:${line}`], status: params[`status:${line}`] } : {};
    const person = readImportRow_(type, columns, cells, ministries, days[number], params, chosen);
    // A parent who turns out to be a minister keeps their one record, with their kids.
    let parent = type === 'minister' && person.attributes.whatsapp
      ? everyone.find((other) => other.type === 'adult' && other.whatsapp === person.attributes.whatsapp) : null;
    const others = parent ? everyone.filter(({ id }) => id !== parent.id) : everyone;
    // A parent with the same name but another number may be someone else, so the visitor decides.
    const isKnown = others.some((other) => !(type === 'minister' && other.type === 'adult') && isSamePerson_(other, person.attributes));
    const ministers = others.filter((other) => other.type === 'minister' && isSamePerson_(other, person.attributes));
    const known = type === 'minister' && ministers.length === 1 ? ministers[0] : null;
    const found = isKnown ? null : findLookalike_(person.attributes, others);
    const match = found ? readMatch_(found, type, params[`person:${line}`]) : null;
    if (match && match.choice === 'same') {
      parent = found.other;
      joinRecords_(person, parent);
    }
    const lookalike = match && !match.choice ? found.text : '';
    return { line, ...person, parentId: parent ? parent.id : null, isExisting: isKnown || Boolean(lookalike), lookalike, match, known, changes: known ? readChanges_(known, chosen) : null };
  });
  plan.people.forEach((person, number) => {
    // Someone who sent a form twice corrected it the second time, so the last one counts.
    const later = plan.people.slice(number + 1).reverse().find((other) => isSamePerson_(other.attributes, person.attributes));
    if (later) Object.assign(person, { isExisting: true, lookalike: t_('imports.newerRow', { line: later.line }), match: null, known: null, changes: null });
    if (person.isExisting) {
      person.problems = [];
      return;
    }
    const twin = plan.people.slice(0, number).find((other) => !other.isExisting && person.attributes.nij && other.attributes.nij === person.attributes.nij);
    if (twin) person.problems.push(t_('imports.repeated', { line: twin.line }));
  });
  if (type === 'kid') {
    plan.parents = joinParents_(plan.people.filter(isReadyToAdd_), everyone, params);
    shareHomes_(plan.people.filter(isReadyToAdd_), plan.parents, everyone);
  }
  return plan;
}

/** What was picked on the page for a minister who is already here, if it differs from what the app has. Otherwise null. */
function readChanges_(known, chosen) {
  const changes = Object.entries(chosen).filter(([column, value]) => (
    ((column === 'class' && value === '') || Person.columns[column].choices.includes(value)) && (value || null) !== (known[column] || null)
  ));
  return changes.length ? Object.fromEntries(changes.map(([column, value]) => [column, value || null])) : null;
}

/** What the visitor can choose for someone who may already be here, and what they chose: '' to skip, 'same' or 'other'. */
function readMatch_({ text, other, canBeOther }, type, answer) {
  const values = ['', ...(type === 'minister' && other.type === 'adult' ? ['same'] : []), ...(canBeOther ? ['other'] : [])];
  return {
    text,
    choice: values.includes(answer) ? answer : '',
    choices: values.map((value) => ({ value, label: t_(`imports.match.${value || 'skip'}`, { name: other.name }) })),
  };
}

/** A parent who is also this minister keeps the number their kids' records use. The other one goes in the notes. */
function joinRecords_({ attributes, checks }, parent) {
  const { whatsapp } = attributes;
  const isOther = parent.whatsapp && whatsapp && parent.whatsapp !== whatsapp;
  if (isOther) checks.push(t_('imports.keepsPhone', { phone: phoneText_(parent.whatsapp), other: phoneText_(whatsapp) }));
  const notes = [parent.notes, attributes.notes, isOther ? t_('imports.otherPhonesNote', { phones: phoneText_(whatsapp) }) : ''].filter(Boolean).join('\n');
  Object.assign(attributes, { whatsapp: parent.whatsapp || whatsapp, ...(notes ? { notes } : {}) });
}

/**
 * Gives the kids of one parent the same home, so it is corrected in one place. A
 * brother or sister who is already in the app comes first, then the last row.
 */
function shareHomes_(kids, parents, everyone) {
  const homes = Object.fromEntries(Address.all().filter(({ place_type }) => place_type === 'home').map((address) => [address.id, address]));
  const byId = Object.fromEntries(everyone.map((person) => [person.id, person]));
  const links = Guardianship.all();
  const shared = {};
  kids.filter(({ home, parents: [parent] }) => home && parent).forEach(({ home, parents: [{ key }] }) => {
    if (shared[key] && shared[key].id) return;
    const { id } = parents[key];
    const siblings = id ? links.filter(({ guardian_id }) => guardian_id === id).map(({ kid_id }) => byId[kid_id]) : [];
    const [address] = siblings.map((sibling) => sibling && homes[sibling.address_id]).filter(Boolean);
    shared[key] = address ? { id: address.id, country: address.country, area: address.area || choiceLabel_('region', address.region) || address.name } : home;
  });
  kids.forEach((kid) => {
    const home = kid.home && kid.parents.length ? shared[kid.parents[0].key] : kid.home;
    if (home && nameKey_(home.area) !== nameKey_(kid.home.area)) kid.checks.push(t_('imports.oneHome', { typed: kid.home.area, area: home.area }));
    kid.home = home;
  });
}

/** `chosen` is what was picked for this row on the page. It comes before what the list says. */
function readImportRow_(type, columns, row, ministries, gradeDay, params, chosen) {
  const attributes = { type };
  const problems = {};
  const checks = [];
  const joined = new Map();
  const cells = {};
  columns.forEach((column, index) => {
    const cell = column && column.key === 'name' ? properName_(row[index]) : tidyName_(row[index]);
    if (!column || isBlankCell_(cell)) return;
    cells[column.key] = cell;
    try {
      if (column.ministry) {
        if (readYesNo_(cell)) joined.set(column.ministry.id, column.ministry);
      } else if (column.key === 'ministries') {
        cell.split(',').map(tidyName_).filter(Boolean).forEach((name) => {
          const ministry = findImportMinistry_(name, ministries);
          if (!ministry) throw new Error(t_('imports.unknown', { value: name }));
          joined.set(ministry.id, ministry);
        });
      } else if (column.key === 'courses') {
        cell.split(',').map(tidyName_).filter(Boolean).forEach((name) => {
          const course = LDP_COLUMNS_.find((known) => nameKey_(known) === nameKey_(name));
          if (!course) throw new Error(t_('imports.unknown', { value: name }));
          attributes[course] = true;
        });
      } else if (hasOwn_(Person.columns, column.key) && !(type === 'kid' && ['grade', 'whatsapp'].includes(column.key))) {
        const value = readImportCell_(column.key, cell);
        // "MSJ 1, MSJ 2" in one column and FALSE in another shouldn't cancel each other.
        if (!(LDP_COLUMNS_.includes(column.key) && attributes[column.key])) attributes[column.key] = value;
      }
    } catch (error) {
      problems[column.key] = `${column.label} ${error.message}`;
    }
  });
  if (type === 'minister' && !cells.position && Person.columns.position.choices.includes(params.position)) attributes.position = params.position;
  Object.entries(chosen).forEach(([column, value]) => {
    const isEmptied = column === 'class' && value === '';
    if (!isEmptied && !Person.columns[column].choices.includes(value)) return;
    attributes[column] = value || null;
    delete problems[column];
    // A date and a reason from the list no longer fit someone who is active after all.
    if (value === 'active') ['status_on', 'left_reason'].forEach((name) => { delete attributes[name]; delete problems[name]; });
  });
  const kid = type === 'kid' ? readKid_(attributes, cells, problems, checks, gradeDay, params) : {};
  joined.forEach((ministry, id) => {
    if (canServeIn_(ministry, type)) return;
    joined.delete(id);
    checks.push(t_('imports.ministersOnly', { ministry: ministry.name }));
  });

  try {
    Person.check(attributes);
  } catch (error) {
    if (error.name !== 'ValidationError') throw error;
    // A value that couldn't be read isn't also "required".
    Object.entries(error.errors).filter(([column]) => !problems[column])
      .forEach(([column, problem]) => { problems[column] = `${columnLabel_(column)} ${problem}`; });
  }
  return { name: attributes.name || '', attributes, ministries: Array.from(joined.values()), problems: Object.values(problems), checks, ...kid };
}

/** Fills in what is different for a kid. Returns their { school, home, parents, grade }, with `grade` as it is today. */
function readKid_(attributes, cells, problems, checks, gradeDay, params) {
  if (!cells.position) attributes.position = 'simpatisan';

  // "Other" is explained in the next column of a form.
  const typed = [cells.grade, cells.grade_other].filter(Boolean);
  const grade = typed.map(readGrade_).find(Boolean) || '';
  if (typed.length && !grade) checks.push(t_('imports.grade', { value: typed.join(', ') }));
  const school = cells.school ? readSchoolName_(cells.school, grade) : '';
  const today = grade ? gradeAfter_(grade, gradeDay, today_(), schoolYearStart_(school ? findSchool_(school) || { name: school } : null)) : '';
  if (grade) Object.assign(attributes, { grade, grade_on: gradeDay });
  // Kids stay in the last class until a leader graduates them.
  if (!cells.class && today) attributes.class = usualClass_(today) || Person.columns.class.choices[Person.columns.class.choices.length - 1];

  const usualAge = { preschool: 0, nursery_1: 3, nursery_2: 4, kindergarten: 0, kindergarten_1: 5, kindergarten_2: 6, kindergarten_3: 6 }[grade] || Number(grade) + 6;
  if (attributes.born_on && usualAge) {
    const age = Number(gradeDay.slice(0, 4)) - Number(attributes.born_on.slice(0, 4));
    const values = { grade: choiceLabel_('grade', grade), date: display_('date', attributes.born_on) };
    // Too young for any school, so it is the birthday that is wrong, often its year.
    if (age < Math.min(usualAge - 1, 3)) problems.born_on = t_('imports.tooYoung', values);
    else if (Math.abs(age - usualAge) > 1) checks.push(t_('imports.age', values));
  }

  const usual = Guardianship.columns.relationship.choices.includes(params.relationship) ? params.relationship : 'parent';
  const parents = readParents_(cells, checks, usual);
  if (cells.whatsapp) {
    try {
      const number = readImportPhone_(cells.whatsapp);
      const parent = parents.find(({ whatsapp }) => whatsapp === number);
      const who = ['mother', 'father'].find((word) => PARENT_WORDS_[word].test(cells.whatsapp));
      if (parent && who) Object.assign(parent, { relationship: who, isSure: true });
      // A parent's number isn't the kid's own.
      if (!parent && !who) attributes.whatsapp = number;
    } catch (error) {
      checks.push(t_('imports.kidPhone', { value: cells.whatsapp }));
    }
  }
  return { school, home: cells.area ? readArea_(cells.area) : null, parents, grade: today };
}

function saveMinisters_(adding, updating) {
  const updates = planUpdates_(updating); // First, because it can refuse.
  const added = adding.filter(({ parentId }) => !parentId);
  const people = new Map(Person.createAll(added.map(({ attributes }) => attributes)).map(({ id }, index) => [added[index], id]));
  const parents = adding.filter(({ parentId }) => parentId);
  Person.updateAll(parents.map(({ parentId, attributes }) => [parentId, attributes]));
  parents.forEach((person) => people.set(person, person.parentId));
  saveImportedMinistries_(adding, people);
  GroupMembership.updateAll(updates.ending);
  Person.updateAll(updates.people);
  refreshAccess_();
  const count = (text, { length }) => (length ? t_(text, { count: length }) : '');
  return {
    message: [count('imports.added', adding), count('imports.updated', updating)].filter(Boolean).join(' '),
    links: [{ label: t_('people.back'), url: urlFor_('people', { view: 'minister' }) }],
  };
}

/** The new class or status of ministers who are already here, checked together so that none is saved without the others. */
function planUpdates_(updating) {
  const plans = updating.map(({ known, changes }) => {
    const values = changes.status ? { ...changes, status_on: today_(), left_reason: null } : changes;
    try {
      Person.check(values, known);
      return { known, values, ending: changes.status === 'left' ? groupsToEnd_(known, today_()) : [] };
    } catch (error) {
      if (error.name !== 'ValidationError') throw error;
      throw namedError_('Refused', t_('memberships.refused', { name: known.name, problem: Object.values(error.errors)[0] }));
    }
  });
  const ending = plans.flatMap((plan) => plan.ending);
  const ended = new Set(ending.map(([id]) => id));
  const staying = GroupMembership.all().filter(({ id }) => !ended.has(id));
  // Two leaders of one CG can be marked as Left at the same time.
  GroupMembership.all().filter(({ id, role }) => ended.has(id) && role === 'leader').forEach(({ person_id, group_id }) => {
    if (!leadersOf_(group_id, staying).length) throw lastLeaderError_(plans.find(({ known }) => known.id === person_id).known.name, group_id);
  });
  return { ending, people: plans.map(({ known, values }) => [known.id, values]) };
}

function saveKids_(adding, parents) {
  const schoolIds = {};
  School.all().forEach(({ id, name }) => { schoolIds[nameKey_(name)] = id; });
  const schools = new Map(adding.filter(({ school }) => school && !schoolIds[nameKey_(school)]).map(({ school }) => [nameKey_(school), { name: school }]));
  School.createAll(Array.from(schools.values())).forEach(({ id, name }) => { schoolIds[nameKey_(name)] = id; });

  // Siblings share one home. See shareHomes_.
  const homeKey = ({ parents: [parent], attributes }) => (parent ? parent.key : `${attributes.name} ${attributes.born_on}`);
  const homes = new Map(adding.filter(({ home }) => home && !home.id).map((kid) => [homeKey(kid), kid]));
  const addresses = Address.createAll(Array.from(homes.values()).map(({ home, attributes, parents: [parent] }) => (
    addressAttributes_({ name: t_('addresses.home', { name: parent ? parents[parent.key].existing || parents[parent.key].name : attributes.name }), place_type: 'home', ...home })
  )));
  const addressIds = Object.fromEntries(Array.from(homes.keys()).map((key, index) => [key, addresses[index].id]));

  const kids = Person.createAll(adding.map((kid) => ({
    ...kid.attributes,
    school_id: kid.school ? schoolIds[nameKey_(kid.school)] : null,
    address_id: kid.home ? kid.home.id || addressIds[homeKey(kid)] : null,
  })));
  const added = Object.values(parents).filter(({ id }) => !id);
  Person.createAll(added.map(({ name, whatsapp, notes }) => ({ type: 'adult', name, whatsapp, notes }))).forEach(({ id }, index) => { added[index].id = id; });
  Guardianship.createAll(adding.flatMap((kid, index) => {
    const own = Array.from(new Set(kid.parents.map(({ key }) => key)));
    return own.map((key, place) => ({ kid_id: kids[index].id, guardian_id: parents[key].id, relationship: parents[key].relationship, main: !place }));
  }));
  saveImportedMinistries_(adding, new Map(adding.map((kid, index) => [kid, kids[index].id])));
  refreshAccess_();
  return {
    message: t_('imports.addedKids', { count: kids.length, parents: added.length }),
    links: [{ label: t_('people.back'), url: urlFor_('people', { view: 'kid' }) }, { label: t_('groups.kidsWithout'), url: urlFor_('people', { view: 'unplaced' }) }],
  };
}

function saveImportedMinistries_(people, ids) {
  MinistryMembership.createAll(people.flatMap((person) => person.ministries.map((ministry) => ({ person_id: ids.get(person), ministry_id: ministry.id }))));
}

/** What the page shows before anything is saved. */
function importPreview_({ headings, columns, people, parents }, type) {
  const adding = people.filter(isReadyToAdd_);
  const wrong = people.filter(({ problems }) => problems.length);
  const maybe = people.filter(({ lookalike }) => lookalike);
  const existing = people.filter(({ isExisting, lookalike }) => isExisting && !lookalike);
  const toCheck = adding.filter(({ checks }) => checks.length);
  const hasName = columns.some((column) => column && column.key === 'name');
  const count = (text, list) => (list.length ? t_(text, { count: list.length }) : '');
  const shown = new Set();
  return {
    message: !hasName ? t_('imports.noName') : [
      t_('imports.willAdd', { count: adding.length }),
      count('imports.toCheck', toCheck),
      count('imports.willSkip', existing),
      count('imports.maybeSkip', maybe),
      count('imports.wrong', wrong),
    ].filter(Boolean).join(' '),
    hasName,
    expected: adding.length,
    options: importOptions_(type, Ministry.all().filter(({ active }) => active)).map(({ key, label }) => ({ value: key, label })),
    columns: headings.map((heading, index) => ({ heading: heading || t_('imports.columnNumber', { number: index + 1 }), key: columns[index] ? columns[index].key : '' })),
    // Problems first, so nobody has to look for them.
    people: [...wrong, ...toCheck, ...maybe, ...existing, ...adding.filter((person) => !toCheck.includes(person))].map((person) => ({
      line: person.line,
      name: person.name,
      problems: person.problems,
      checks: person.checks,
      isExisting: person.isExisting,
      lookalike: person.lookalike,
      match: person.match,
      becomesMinister: Boolean(person.parentId),
      isKnown: Boolean(person.known),
      // What the app has now, and what was picked here before this check.
      saved: person.known ? { class: person.known.class || '', status: person.known.status } : null,
      ...pickedValues_(person),
      isReady: isReadyToAdd_(person),
      details: importDetails_(person),
      parents: isReadyToAdd_(person) && type === 'kid' ? person.parents.map(({ key }) => {
        const isRepeat = shown.has(key);
        shown.add(key);
        const { name, whatsapp, existing: other, relationship } = parents[key];
        return { key, name: other || name, phone: whatsapp ? phoneText_(whatsapp) : '', note: other ? t_('imports.alreadyHere') : '', relationship, isRepeat };
      }) : [],
    })),
  };
}

/** The class and status to show in a minister's row. */
function pickedValues_({ attributes, known, changes }) {
  const { class: name, status } = known ? { ...known, ...changes } : attributes;
  return { class: name || '', status: status || 'active' };
}

function importDetails_({ attributes, ministries, problems, school, home, grade }) {
  return [
    // A minister's class and status have their own columns.
    attributes.type === 'kid' ? choiceLabel_('class', attributes.class) : '',
    choiceLabel_('position', attributes.position),
    choiceLabel_('grade', grade || null),
    school,
    home ? home.area : '',
    attributes.born_on && !problems.length ? display_('date', attributes.born_on) : '',
    attributes.type === 'kid' && attributes.whatsapp ? phoneText_(attributes.whatsapp) : '',
    ...passedCourses_(attributes, LDP_COLUMNS_),
    ...ministries.map((ministry) => ministry.name),
    attributes.type === 'kid' && attributes.status && attributes.status !== 'active' ? choiceLabel_('status', attributes.status) : '',
  ].filter(Boolean).join(' · ');
}
