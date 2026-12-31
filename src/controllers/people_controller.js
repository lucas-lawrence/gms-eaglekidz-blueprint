// Shown in their own section, not with the other details.
const LDP_COLUMNS_ = ['msj_1', 'msj_2', 'msj_3', 'msj_4', 'cgt_1', 'cgt_2', 'cgt_3'];

/** The columns that apply to each type of person, in the order they are shown. */
const PERSON_COLUMNS_ = {
  kid: ['name', 'born_on', 'gender', 'whatsapp', 'email', 'address_id', 'school_id', 'grade', 'class', 'position', 'followed_up_by_id', 'nij', 'water_baptised', 'water_baptised_on', 'holy_spirit_baptised', ...LDP_COLUMNS_, 'status', 'left_reason', 'notes'],
  minister: ['name', 'born_on', 'gender', 'whatsapp', 'email', 'address_id', 'class', 'serving_since', 'position', 'followed_up_by_id', 'nij', 'water_baptised', 'water_baptised_on', 'holy_spirit_baptised', ...LDP_COLUMNS_, 'status', 'left_reason', 'notes'],
  adult: ['name', 'gender', 'whatsapp', 'email', 'address_id', 'notes'],
};

const PeopleController = {
  /** Everyone, with a view for each class, ministers, and parents and guardians. Other adults come last. */
  index(request) {
    const everyone = Person.all();
    const names = Object.fromEntries(everyone.map(({ id, name }) => [id, name]));
    const mainGuardians = {};
    const kids = {};
    Guardianship.all().forEach((link) => {
      if (link.main) mainGuardians[link.kid_id] = names[link.guardian_id];
      (kids[link.guardian_id] = kids[link.guardian_id] || []).push(names[link.kid_id]);
    });
    const addresses = Object.fromEntries(Address.all().map((address) => [address.id, address]));
    const schools = Object.fromEntries(School.all().map(({ id, name }) => [id, name]));
    const labels = groupLabels_();
    const ministries = ministryNames_();
    const people = everyone
      .filter(({ id }) => canSeePerson_(id))
      .map((person) => {
        // Some people are only seen in short, without their family.
        const isBrief = !canSeeDetails_(person.id);
        const { area = '', region = '' } = (canSeeHome_(person.id) && addresses[person.address_id]) || {};
        const isUnplaced = person.type === 'kid' && person.status === 'active' && !labels[person.id];
        return {
          ...person,
          isBrief,
          guardian: (!isBrief && mainGuardians[person.id]) || '',
          kids: (!isBrief && kids[person.id]) || [],
          groups: labels[person.id] || [],
          school: schools[person.school_id] || '',
          courses: isBrief ? [] : [...passedCourses_(person, COURSES_.msj), ...passedCourses_(person, COURSES_.cgt)],
          ministries: (!isBrief && ministries[person.id]) || [],
          area,
          region,
          views: [
            person.type === 'adult' ? null : person.type,
            // The class views are for its kids. Its ministers can be found with the Class filter.
            person.type === 'kid' ? person.class : null,
            !isBrief && (person.type === 'adult' || kids[person.id]) ? 'guardian' : null,
            isUnplaced ? 'unplaced' : null,
            person.status === 'active' ? null : 'away',
          ].filter(Boolean).join(' '),
        };
      })
      .sort((a, b) => Number(a.type === 'adult') - Number(b.type === 'adult') || byName_(a, b));
    const views = [
      { value: 'kid', label: t_('people.kids') },
      ...choicesFor_(Person, 'class'),
      { value: 'minister', label: t_('people.ministers') },
      { value: 'guardian', label: t_('people.guardians') },
      { value: 'unplaced', label: t_('groups.kidsWithout') },
      ...(people.some(({ status }) => status !== 'active') ? [{ value: 'away', label: t_('people.away') }] : []),
    ];
    return render_('people/index', { title: t_('people.title'), people, views, view: request.params.view || '', oddNames: access_().isAdmin ? nameFixes_().length : 0 });
  },

  show(request) {
    const everyone = Person.all();
    const byId = Object.fromEntries(everyone.map((person) => [person.id, person]));
    const person = hasOwn_(byId, request.params.id) && canSeePerson_(request.params.id) ? byId[request.params.id] : null;
    const isFull = Boolean(person) && canSeeDetails_(person.id);
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });

    const links = Guardianship.all();
    const hidden = isFull ? ['name', 'address_id', ...LDP_COLUMNS_] : ['name', 'address_id', ...LDP_COLUMNS_, 'email', 'followed_up_by_id', 'nij', 'water_baptised', 'water_baptised_on', 'holy_spirit_baptised', 'notes'];
    if (!isFull || person.status !== 'left') hidden.push('left_reason');
    const columns = PERSON_COLUMNS_[person.type].filter((column) => !hidden.includes(column));
    if (person.status_on) columns.splice(columns.indexOf('status') + 1, 0, 'status_on');
    const rows = recordRows_(Person, { ...person, grade: currentGrade_(person) }, columns);
    if (person.born_on) {
      const age = { label: t_('columns.age'), value: String(yearsBetween_(person.born_on, today_())) };
      rows.splice(columns.indexOf('born_on') + 1, 0, age);
    }
    const allGroups = Object.fromEntries(ConnectGroup.all().map((group) => [group.id, group]));
    const memberships = GroupMembership.where({ person_id: person.id })
      .filter(({ group_id }) => allGroups[group_id])
      .map((membership) => ({ ...membership, group: allGroups[membership.group_id] }))
      .sort((a, b) => b.started_on.localeCompare(a.started_on));
    return render_('people/show', {
      title: person.name,
      person,
      rows,
      isFull,
      ministries: (isFull && ministryNames_()[person.id]) || [],
      canEdit: canEditPerson_(person.id),
      // Only for those who manage users, so nobody else learns who has an account.
      canGiveAccess: person.type !== 'adult' && canOpenPage_('users/new'),
      accounts: canOpenPage_('users/new') ? User.where({ person_id: person.id }).map((user) => ({ ...user, role: recordName_(Role, Role.find(user.role_id) || {}) })) : [],
      groups: memberships.filter(isCurrent_),
      pastGroups: memberships.filter((membership) => !isCurrent_(membership)),
      labels: groupLabels_()[person.id] || [],
      canGraduate: canGraduate_(person) && canEditPerson_(person.id),
      graduations: Graduation.where({ person_id: person.id }).sort((a, b) => b.graduated_on.localeCompare(a.graduated_on)),
      coaches: Object.values(allGroups).filter(({ coach_id, active }) => active && coach_id === person.id),
      hasHome: canSeeHome_(person.id),
      address: canSeeHome_(person.id) && person.address_id ? Address.find(person.address_id) : null,
      guardians: !isFull ? [] : links.filter((link) => link.kid_id === person.id && byId[link.guardian_id])
        .map((link) => ({ ...link, person: byId[link.guardian_id] }))
        .sort((a, b) => Number(b.main) - Number(a.main)),
      kids: links.filter((link) => link.guardian_id === person.id && byId[link.kid_id] && canSeeDetails_(link.kid_id))
        .map((link) => ({ ...link, person: byId[link.kid_id] })),
    });
  },

  /** Asks for the type first, because it decides which fields, positions and ministries there are. */
  add(request) {
    const type = typesToAdd_().find((value) => value === request.params.type);
    if (!type) {
      return render_('people/choose_type', {
        title: t_('people.add'),
        types: typesToAdd_().map((value) => ({ value, url: urlFor_('people/new', { type: value }) })),
      });
    }
    return showPersonForm_({ status: 'active', position: 'simpatisan' }, type);
  },

  edit(request) {
    const person = Person.find(request.params.id);
    if (!person || !canEditPerson_(person.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showPersonForm_(person, (access_().isAdmin && personType_(request.params.type)) || person.type);
  },

  /** Adds a person, or changes one if the form sent an id. */
  save(request) {
    const { id } = request.params;
    const type = personType_(request.params.type);
    if (!type) throw namedError_('Refused', t_('people.chooseType'));
    const previous = id ? Person.find(id) : null;
    // Only an admin changes what someone is. Anyone else could lose sight of them.
    requireAccess_(id ? previous && canEditPerson_(id) && (access_().isAdmin || previous.type === type) : typesToAdd_().includes(type));
    if (previous && type === 'adult' && Person.where({ followed_up_by_id: id }).length) {
      throw namedError_('Refused', t_('people.stillFollowsUp'));
    }

    // Values that don't apply to this type are emptied, such as a minister's grade.
    const attributes = { type };
    new Set(Object.values(PERSON_COLUMNS_).flat()).forEach((column) => {
      attributes[column] = PERSON_COLUMNS_[type].includes(column) ? request.params[column] : null;
    });
    // A name that was already saved this way may be right, so only a new one gets its capitals.
    if (!previous || attributes.name !== previous.name) attributes.name = properName_(attributes.name);
    // The parents' form has no date of birth or status, so those stay as they are.
    if (type === 'adult') {
      attributes.status = previous ? previous.status : 'active';
      attributes.born_on = previous ? previous.born_on : null;
    }
    const group = previous || type === 'adult' ? null : readNewGroup_(request.params.group_id);
    if (!previous && !attributes.class && type === 'kid') {
      if (group) attributes.class = group.class;
      else if (attributes.grade) attributes.class = usualClass_(attributes.grade);
    }
    checkPersonChoices_(attributes, previous);
    const isChanged = attributes.status !== (previous ? previous.status : 'active');
    if (attributes.status !== 'left') attributes.left_reason = null;
    // The day someone left can be typed, because it is often noticed later.
    if (type !== 'adult' && attributes.status !== 'active' && request.params.status_on) attributes.status_on = request.params.status_on;
    else if (isChanged) attributes.status_on = today_();

    // The form shows today's grade, so what comes back is right today.
    attributes.grade_on = attributes.grade ? today_() : null;

    // A school is typed by name. It is found or added when the person is saved.
    attributes.school_id = null;
    const schoolName = type === 'kid' ? officialSchoolName_(tidyName_(request.params.school)) : '';
    const { person, leftGroups } = savePerson_(previous, attributes, newAddress_({ ...request.params, name: attributes.name }, previous), schoolName, group, request.params);
    refreshAccess_();
    const view = { label: t_('people.view'), url: urlFor_('people/show', { id: person.id }) };
    const back = { label: t_('people.back'), url: peopleUrl_(person.type) };
    if (previous && isChanged && person.status === 'left') {
      const message = t_(leftGroups.length ? 'people.leftWithGroups' : 'people.nowLeft', { name: person.name, groups: leftGroups.join(', ') });
      return canSeePerson_(person.id) ? { message, links: [view, back] } : { message: `${message} ${t_('people.leftHidden')}`, links: [back] };
    }
    if (previous) return { message: t_('common.changesSaved'), links: [view, back] };
    const next = person.type === 'kid' ? [{ label: t_('guardians.add'), url: urlFor_('guardians/new', { kid: person.id }) }] : [];
    if (person.type !== 'adult' && !group) next.push({ label: t_('memberships.add'), url: urlFor_('memberships/new', { person: person.id }) });
    return {
      message: t_('people.added', { name: person.name }),
      links: [...next, view, back, { label: t_('common.addAnother'), url: urlFor_('people/new', { type: person.type }) }],
    };
  },
};

/** The address typed on a person's form, or null if they left it empty. */
function newAddress_(params, previous) {
  const isFilled = ['area', 'region', 'street', 'postal_code', 'floor', 'unit', 'building'].some((column) => params[column]);
  if (!isFilled || (previous && previous.address_id)) return null;
  const { country, area, region, street, postal_code, floor, unit, building } = params;
  const name = t_('addresses.home', { name: params.name });
  return addressAttributes_({ name, place_type: 'home', country, area, region, street, postal_code, floor, unit, building });
}

/**
 * Saves a person, with their new address and school if there are any, and their
 * ministries. All of them are checked first, so none is saved without the others.
 * Returns the person, and the names of the CGs they are no longer in because they left.
 */
function savePerson_(previous, attributes, address, schoolName, group, params) {
  return withLock_(() => {
    const errors = {};
    const collect = (check, rename = {}) => {
      try {
        check();
      } catch (error) {
        if (error.name !== 'ValidationError') throw error;
        Object.entries(error.errors).forEach(([column, problem]) => { errors[rename[column] || column] = problem; });
      }
    };
    const school = schoolName ? findSchool_(schoolName) : null;
    const isNewSchool = Boolean(schoolName) && !school;
    const values = { ...attributes, school_id: school ? school.id : null };
    if (address && attributes.address_id) errors.address_id = t_('problems.oneAddress');
    if (address) collect(() => Address.check(address));
    if (isNewSchool) collect(() => School.check({ name: schoolName }), { name: 'school' });
    collect(() => Person.check(values, previous));
    if (group && attributes.type === 'kid' && group.class !== attributes.class) errors.group_id = t_('problems.groupOtherClass');
    if (Object.keys(errors).length) throw validationError_('Person', errors);
    if (group && values.status !== 'active') throw validationError_('Person', { group_id: t_('problems.activeOnly') });
    const ending = previous && values.status === 'left' ? groupsToEnd_(previous, values.status_on || previous.status_on || today_()) : [];

    if (isNewSchool) values.school_id = School.create({ name: schoolName }).id;
    if (address) values.address_id = Address.create(address).id;
    GroupMembership.updateAll(ending);
    const person = previous ? Person.update(previous.id, values) : Person.create(values);
    if (group) GroupMembership.create({ person_id: person.id, group_id: group.id, role: 'member', started_on: today_() });
    saveMinistries_(person, params);
    return { person, leftGroups: ending.map(([id]) => groupName_(ConnectGroup.find(GroupMembership.find(id).group_id))) };
  });
}

/**
 * The changes that take someone who left out of their CGs on that date. Stops if
 * one of them would have no leader, or isn't the visitor's to change.
 */
function groupsToEnd_(person, date) {
  const memberships = GroupMembership.all();
  const own = memberships.filter((membership) => isCurrent_(membership) && membership.person_id === person.id);
  own.forEach(({ group_id, role, started_on }) => {
    const group = groupName_(ConnectGroup.find(group_id));
    if (!canEditGroup_(group_id)) throw validationError_('Person', { status: t_('problems.stillInGroup', { group }) });
    if (role === 'leader' && leadersOf_(group_id, memberships).length === 1) throw lastLeaderError_(person.name, group_id);
    if (date < started_on) throw validationError_('Person', { status_on: t_('problems.beforeJoined') });
  });
  return own.map(({ id }) => [id, { ended_on: date }]);
}

/**
 * Adds and removes someone's ministries, from the fields named `ministry:<id>`.
 * One that isn't in the form stays as it was. One that their type can't be in is removed.
 */
function saveMinistries_(person, params) {
  const current = MinistryMembership.where({ person_id: person.id });
  const currentIds = current.map(({ ministry_id }) => ministry_id);
  const wanted = ministriesFor_(person.type, currentIds).map(({ id }) => id).filter((id) => {
    const field = `ministry:${id}`;
    return hasOwn_(params, field) ? String(params[field]) === 'true' : currentIds.includes(id);
  });
  current.filter(({ ministry_id }) => !wanted.includes(ministry_id)).forEach(({ id }) => MinistryMembership.delete(id));
  MinistryMembership.createAll(wanted.filter((id) => !currentIds.includes(id)).map((id) => ({ person_id: person.id, ministry_id: id })));
}

/** Parents are added from their kid's page, so only an admin can start with one. */
function typesToAdd_() {
  return Person.columns.type.choices.filter((type) => access_().isAdmin || type !== 'adult');
}

/** The CG chosen for a new person. Someone who isn't an admin has to choose, or they could not see the person afterwards. */
function readNewGroup_(id) {
  if (!id && access_().isAdmin) return null;
  if (!id) throw validationError_('Person', { group_id: t_('problems.required') });
  const group = canEditGroup_(id) ? ConnectGroup.find(id) : null;
  if (!group || !group.active) throw validationError_('Person', { group_id: t_('problems.noMatch') });
  return group;
}

/** Stops someone from choosing a position, leader or address outside what they may use. A value that was already there can stay. */
function checkPersonChoices_(attributes, previous) {
  if (access_().isAdmin) return;
  const errors = {};
  const isNew = (column) => attributes[column] && !(previous && previous[column] === attributes[column]);
  if (isNew('position') && !canGivePosition_(attributes.position)) errors.position = t_('problems.positionTooHigh');
  if (isNew('followed_up_by_id') && !canPlacePerson_(attributes.followed_up_by_id)) errors.followed_up_by_id = t_('problems.noMatch');
  if (isNew('address_id')) {
    const address = Address.find(attributes.address_id);
    if (!address || !canUseAddress_(address, Person.all())) errors.address_id = t_('problems.noMatch');
  }
  if (Object.keys(errors).length) throw validationError_('Person', errors);
}

/** The People page, on the view where this type of person is shown. */
function peopleUrl_(type) {
  return urlFor_('people', type === 'adult' ? { view: 'guardian' } : {});
}

function byName_(a, b) {
  return String(a.name).localeCompare(String(b.name));
}

/** Returns the type if it is one of the known ones, or null. */
function personType_(type) {
  return Person.columns.type.choices.includes(type) ? type : null;
}

function showPersonForm_(record, type) {
  const lowest = POSITIONS_.indexOf('sponsor');
  const everyone = Person.all();
  const leaders = type === 'adult' ? [] : everyone
    .filter((person) => person.id === record.followed_up_by_id || canPlacePerson_(person.id))
    .filter((person) => person.id !== record.id && POSITIONS_.indexOf(person.position) >= lowest && person.status !== 'left')
    .sort(byName_)
    .map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` }));
  const isOwnPosition = (position) => record.type === type && position === record.position;
  const ministryIds = record.id ? MinistryMembership.where({ person_id: record.id }).map(({ ministry_id }) => ministry_id) : [];
  return render_('people/form', {
    title: t_(record.id ? 'people.edit' : 'people.add'),
    record,
    type,
    leaders,
    ministries: ministriesFor_(type, ministryIds).map(({ id, name }) => ({ id, name, isIn: ministryIds.includes(id) })),
    schools: type === 'kid' ? schoolSuggestions_() : [],
    school: (School.find(record.school_id) || { name: '' }).name,
    positions: choicesFor_(Person, 'position').filter(({ value }) => (
      isOwnPosition(value) || (fitsPosition_(type, value) && (value === record.position || canGivePosition_(value)))
    )),
    groups: record.id || type === 'adult' ? null : ConnectGroup.all().filter(({ id, active }) => active && canEditGroup_(id))
      .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
      .map((group) => ({ value: group.id, label: `${groupName_(group)} (${choiceLabel_('class', group.class)})` })),
    needsGroup: !access_().isAdmin,
    addresses: addressesToChoose_(everyone, record.address_id).sort(byName_).map((address) => ({ value: address.id, label: [address.name, address.street || address.area || choiceLabel_('region', address.region)].filter(Boolean).join(', ') })),
    typeLinks: choicesFor_(Person, 'type').filter(({ value }) => (record.id ? access_().isAdmin : typesToAdd_().includes(value))).map(({ value, label }) => ({
      label,
      isCurrent: value === type,
      url: urlFor_(record.id ? 'people/edit' : 'people/new', record.id ? { id: record.id, type: value } : { type: value }),
    })),
  });
}
