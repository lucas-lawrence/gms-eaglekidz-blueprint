const GROUP_COLUMNS_ = ['class', 'coach_id', 'address_id', 'online', 'meeting_day', 'meeting_time', 'started_on', 'notes'];

const GroupsController = {
  index(request) {
    const people = Object.fromEntries(Person.all().map((person) => [person.id, person]));
    const names = namesById_(Person);
    const addresses = Object.fromEntries(Address.all().map((address) => [address.id, address]));
    const current = GroupMembership.all().filter(isCurrent_);
    const multiplications = Multiplication.all();
    const groups = ConnectGroup.all().filter(({ id }) => canSeeGroup_(id)).map((group) => {
      const members = current.filter(({ group_id }) => group_id === group.id);
      return {
        ...group,
        leader: leadersOf_(group.id, members).map(({ person_id }) => names[person_id]).join(', '),
        coach: names[group.coach_id] || '',
        place: groupPlace_(group, addresses[group.address_id]),
        health: groupHealth_(group, multiplications),
        ready: readyToMultiply_(members.filter(({ person_id }) => people[person_id]).map(({ person_id, role }) => ({ person: people[person_id], role }))),
        // Without the tandem, as on the home page.
        size: members.filter(({ role }) => role !== 'tandem').length,
      };
    }).sort((a, b) => a.code.localeCompare(b.code));
    return render_('groups/index', { title: t_('groups.title'), groups });
  },

  show(request) {
    const group = ConnectGroup.find(request.params.id);
    if (!group || !canSeeGroup_(group.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const people = Object.fromEntries(Person.all().map((person) => [person.id, person]));
    const memberships = GroupMembership.where({ group_id: group.id })
      .filter(({ person_id }) => people[person_id])
      .map((membership) => ({ ...membership, person: people[membership.person_id] }))
      .sort((a, b) => byName_(a.person, b.person));
    const current = memberships.filter(isCurrent_);
    const names = Object.fromEntries(ConnectGroup.all().filter(({ id }) => canSeeGroup_(id)).map((other) => [other.id, groupName_(other)]));
    const multiplications = Multiplication.all();
    const origin = multiplications.find(({ new_group_id }) => new_group_id === group.id);
    return render_('groups/show', {
      title: groupName_(group),
      group,
      canEdit: canEditGroup_(group.id),
      health: groupHealth_(group, multiplications),
      ready: readyToMultiply_(current),
      names,
      originId: origin && names[origin.group_id] ? origin.group_id : null,
      multiplications: multiplications.filter(({ group_id }) => group_id === group.id).sort((a, b) => b.multiplied_on.localeCompare(a.multiplied_on)),
      coach: people[group.coach_id] || null,
      leaders: current.filter(({ role }) => role === 'leader'),
      tandem: current.find(({ role }) => role === 'tandem') || null,
      members: current.filter(({ role }) => role === 'member'),
      past: memberships.filter((membership) => !isCurrent_(membership)).sort((a, b) => b.ended_on.localeCompare(a.ended_on)),
      address: group.address_id ? Address.find(group.address_id) : null,
    });
  },

  add(request) {
    const { choices } = ConnectGroup.columns.class;
    const groupClass = choices.includes(request.params.class) ? request.params.class : '';
    return showGroupForm_({ class: groupClass, active: true });
  },

  edit(request) {
    const group = ConnectGroup.find(request.params.id);
    if (!group || !canEditGroup_(group.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showGroupForm_(group);
  },

  /** Adds a CG with one or two leaders, or changes a CG. Leaders are changed on their own page. */
  save(request) {
    const { id, leader_id, second_leader_id, active, multiplied_from_id, last_multiplied_on } = request.params;
    return withLock_(() => {
      const attributes = Object.fromEntries(GROUP_COLUMNS_.map((column) => [column, request.params[column]]));
      if (id) requireAccess_(canEditGroup_(id));
      checkGroupChoices_(attributes, id ? ConnectGroup.find(id) : null);
      attributes.code = groupCode_(request.params.code, id) || (id ? '' : nextGroupCode_(attributes.class));
      if (id) {
        const changes = { ...attributes, active };
        ConnectGroup.check(changes, ConnectGroup.find(id));
        const lastDate = checkLastMultiplied_(last_multiplied_on, attributes.started_on);
        const group = ConnectGroup.update(id, changes);
        if (lastDate && !Multiplication.where({ group_id: id }).length) Multiplication.create({ group_id: id, multiplied_on: lastDate });
        // Closing a CG also ends the time of its leaders and tandem.
        if (!group.active) {
          GroupMembership.where({ group_id: id }).filter(isCurrent_).forEach((membership) => GroupMembership.update(membership.id, { ended_on: today_() }));
        }
        return { message: t_('common.changesSaved'), links: [viewGroup_(group), backToGroups_()] };
      }

      if (!attributes.code && attributes.class) throw validationError_('ConnectGroup', { code: t_('problems.firstCode') });
      ConnectGroup.check(attributes);
      const lastDate = checkLastMultiplied_(last_multiplied_on, attributes.started_on);
      const multiplication = multiplied_from_id ? planMultiplication_(multiplied_from_id, attributes.started_on) : null;
      if (!leader_id) throw validationError_('ConnectGroup', { leader_id: t_('problems.required') });
      const everyone = Person.all();
      const plans = [];
      Object.entries({ leader_id, second_leader_id }).filter(([, personId]) => personId).forEach(([field, personId]) => {
        const person = everyone.find((someone) => someone.id === personId && canPlacePerson_(personId));
        if (!person) throw validationError_('ConnectGroup', { [field]: t_('problems.noMatch') });
        const { memberships } = plans[plans.length - 1] || { memberships: GroupMembership.all() };
        plans.push(planJoin_({ person, group: { ...attributes, id: 'new', active: true }, role: 'leader', date: today_(), everyone, memberships }));
      });

      const group = ConnectGroup.create(attributes);
      if (multiplication) multiplication(group);
      if (lastDate) Multiplication.create({ group_id: group.id, multiplied_on: lastDate });
      plans.forEach(({ ending, starting }) => {
        savePlan_({ ending, starting: starting.map((membership) => ({ ...membership, group_id: group.id })) }, today_());
      });
      return {
        message: t_('groups.added', { group: groupName_(group) }),
        links: [{ label: t_('groups.addMembers'), url: urlFor_('groups/members', { id: group.id }) }, viewGroup_(group), backToGroups_()],
      };
    });
  },

  /** A list to tick, so a whole CG can be filled in one go. */
  members(request) {
    const group = ConnectGroup.find(request.params.id);
    if (!group || !canEditGroup_(group.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const groups = Object.fromEntries(ConnectGroup.all().map((other) => [other.id, other]));
    const current = GroupMembership.all().filter(isCurrent_);
    const choices = Person.all()
      .filter((person) => person.status === 'active' && person.type !== 'adult' && canPlacePerson_(person.id))
      .filter((person) => person.type === 'minister' || person.class === group.class)
      .map((person) => {
        const own = current.filter(({ person_id }) => person_id === person.id);
        return {
          person,
          isHere: own.some(({ group_id }) => group_id === group.id),
          // The only leader of a CG can't move away.
          leads: own.some(({ role, group_id }) => role === 'leader' && leadersOf_(group_id, current).length === 1) && !canJoinSeveral_(person),
          groups: own.map(({ group_id }) => groups[group_id]).filter(Boolean).map(groupName_).join(', '),
        };
      })
      .filter(({ isHere, leads }) => !isHere && !leads)
      .sort((a, b) => byName_(a.person, b.person));
    return render_('groups/members', {
      title: t_('groups.addMembers'),
      group,
      sections: [
        { title: t_('groups.kidsWithout'), choices: choices.filter(({ person, groups: names }) => person.type === 'kid' && !names) },
        { title: t_('groups.kidsElsewhere'), help: t_('groups.willMove'), choices: choices.filter(({ person, groups: names }) => person.type === 'kid' && names) },
        { title: t_('people.ministers'), choices: choices.filter(({ person }) => person.type === 'minister') },
      ].filter((section) => section.choices.length),
    });
  },

  addMembers(request) {
    const { id, started_on } = request.params;
    const chosen = tickedPeople_(request.params);
    return withLock_(() => {
      const group = ConnectGroup.find(id);
      requireAccess_(group && canEditGroup_(id) && chosen.every(canPlacePerson_));
      if (!started_on) throw validationError_('GroupMembership', { started_on: t_('problems.required') });
      if (!chosen.length) throw namedError_('Refused', t_('groups.chooseSomeone'));

      const everyone = Person.all();
      let memberships = GroupMembership.all();
      const plans = chosen.map((personId) => {
        const person = everyone.find((someone) => someone.id === personId);
        if (!person) throw namedError_('RecordNotFound', 'Person not found.');
        const plan = planJoin_({ person, group, role: 'member', date: started_on, everyone, memberships });
        memberships = plan.memberships; // The next person is checked as if this one has already joined.
        return plan;
      });
      savePlans_(plans, started_on);
      return {
        message: t_('groups.membersAdded', { count: plans.length, group: groupName_(group) }),
        links: [viewGroup_(group), backToGroups_()],
      };
    });
  },

  leader(request) {
    const group = ConnectGroup.find(request.params.id);
    const role = request.params.role === 'tandem' ? 'tandem' : 'leader';
    if (!group || !canEditGroup_(group.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const everyone = Person.all();
    const holders = GroupMembership.where({ group_id: group.id, role }).filter(isCurrent_);
    const holder = replacedHolder_(holders, role, request.params.replace);
    const people = peopleFor_(role, everyone, holders.map(({ person_id }) => person_id));
    return render_('groups/leader', {
      title: t_(role === 'leader' ? 'groups.setLeader' : 'groups.setTandem'),
      replace: holder ? holder.id : '',
      group,
      role,
      people,
      holder: holder ? everyone.find(({ id }) => id === holder.person_id) : null,
    });
  },

  setLeader(request) {
    const { id, role, person_id, started_on, keep, replace } = request.params;
    return withLock_(() => {
      requireAccess_(canEditGroup_(id));
      const group = ConnectGroup.find(id);
      const everyone = Person.all();
      const person = everyone.find((someone) => someone.id === person_id && canPlacePerson_(person_id));
      if (!group || !['leader', 'tandem'].includes(role)) throw namedError_('RecordNotFound', 'ConnectGroup not found.');
      const errors = {};
      if (!person) errors.person_id = t_('problems.required');
      if (!started_on) errors.started_on = t_('problems.required');
      if (Object.keys(errors).length) throw validationError_('GroupMembership', errors);

      const memberships = GroupMembership.all();
      const holders = memberships.filter((membership) => isCurrent_(membership) && membership.group_id === id && membership.role === role);
      const replacing = replacedHolder_(holders, role, replace);
      if (replace && !replacing) throw namedError_('RecordNotFound', 'GroupMembership not found.');
      const plan = planJoin_({
        person, group, role, date: started_on, everyone, memberships, replacing, keepAsMember: String(keep) === 'true',
      });
      savePlan_(plan, started_on);
      return { message: t_('common.changesSaved'), links: [viewGroup_(group), backToGroups_()] };
    });
  },
};

/** The date from the CG form, checked before anything is saved, or null when it's empty. */
function checkLastMultiplied_(value, startedOn) {
  const fail = (problem) => { throw validationError_('ConnectGroup', { last_multiplied_on: problem }); };
  let date = null;
  try {
    date = castValue_('date', value);
  } catch (error) {
    fail(error.message);
  }
  if (!date) return null;
  if (date > today_()) fail(t_('problems.future'));
  if (startedOn && date < startedOn) fail(t_('problems.beforeGroup', { date: display_('date', startedOn) }));
  return date;
}

/**
 * Checks that a CG can multiply on a date, and returns a function that saves it
 * once the new CG exists. A date that was already added gets the new CG.
 */
function planMultiplication_(groupId, date) {
  if (!canEditGroup_(groupId) || !ConnectGroup.find(groupId)) throw validationError_('ConnectGroup', { multiplied_from_id: t_('problems.noMatch') });
  if (!date) throw validationError_('ConnectGroup', { started_on: t_('problems.required') });
  const waiting = Multiplication.where({ group_id: groupId, multiplied_on: date }).find(({ new_group_id }) => !new_group_id);
  if (waiting) return (group) => Multiplication.update(waiting.id, { new_group_id: group.id });

  // The new CG doesn't exist yet, so only the date can be checked. Several can start on one day.
  const from = ConnectGroup.find(groupId);
  if (from.started_on && date < from.started_on) {
    throw validationError_('ConnectGroup', { started_on: t_('problems.beforeGroup', { date: display_('date', from.started_on) }) });
  }
  return (group) => Multiplication.create({ group_id: groupId, new_group_id: group.id, multiplied_on: date });
}

/** The ids of the ticked people. Each box is named 'person:<id>'. */
function tickedPeople_(params) {
  return Object.entries(params)
    .filter(([key, value]) => key.startsWith('person:') && String(value) === 'true')
    .map(([key]) => key.slice('person:'.length));
}

/** Stops someone from choosing a coach or place outside what they see. A value that was already there can stay. */
function checkGroupChoices_({ coach_id, address_id }, previous) {
  if (access_().isAdmin) return;
  const errors = {};
  if (!coach_id) errors.coach_id = t_('problems.required');
  else if (!(previous && previous.coach_id === coach_id) && !canChooseCoach_(coach_id)) errors.coach_id = t_('problems.noMatch');
  const address = address_id && !(previous && previous.address_id === address_id) ? Address.find(address_id) : null;
  if (address && !canUseAddress_(address, Person.all())) errors.address_id = t_('problems.noMatch');
  if (Object.keys(errors).length) throw validationError_('ConnectGroup', errors);
}

/** The people who may lead, coach or be the tandem of a CG, as options for a form. */
function peopleFor_(role, everyone, except = []) {
  const isAllowed = {
    leader: (person) => hasPosition_(person, 'cg_leader'),
    coach: (person) => hasPosition_(person, 'coach'),
    tandem: (person) => person.type === 'minister',
  }[role];
  return everyone
    .filter((person) => person.status === 'active' && person.type !== 'adult' && !except.includes(person.id) && canPlacePerson_(person.id) && isAllowed(person))
    .sort(byName_)
    .map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` }));
}

/** Who makes room for a new leader or tandem. There is only one tandem, so a new one always replaces them. */
function replacedHolder_(holders, role, id) {
  return (role === 'tandem' ? holders[0] : holders.find((holder) => holder.id === id)) || null;
}

function viewGroup_(group) {
  return { label: t_('groups.view', { group: groupName_(group) }), url: urlFor_('groups/show', { id: group.id }) };
}

function backToGroups_() {
  return { label: t_('groups.back'), url: urlFor_('groups') };
}

function showGroupForm_(record) {
  const people = Person.all();
  const everyone = people.filter(({ id, status }) => status === 'active' || id === record.coach_id).sort(byName_);
  const optionsWith = (position, isAllowed) => everyone
    .filter((person) => (hasPosition_(person, position) && isAllowed(person.id)) || person.id === record.coach_id)
    .map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` }));
  // The church and its office come before people's homes.
  const rank = ({ place_type }) => (place_type === 'home' ? 1 : 0);
  const { isAdmin, person: me } = access_();
  return render_('groups/form', {
    title: t_(record.id ? 'groups.edit' : 'groups.add'),
    // Someone who isn't an admin starts as the coach, or they could not see the CG afterwards.
    record: record.id || isAdmin ? record : { ...record, coach_id: me.id },
    needsCoach: !isAdmin,
    coaches: optionsWith('coach', canChooseCoach_),
    leaders: record.id ? [] : optionsWith('cg_leader', canPlacePerson_),
    // Once there is a date, more are added on the CG's own page.
    asksLastMultiplied: !record.id || !Multiplication.where({ group_id: record.id }).length,
    origins: record.id ? [] : groupOptions_(({ id, active }) => active && canEditGroup_(id)),
    places: Address.all().filter((address) => address.id === record.address_id || canUseAddress_(address, people))
      .sort((a, b) => rank(a) - rank(b) || byName_(a, b)).map(({ id, name, area }) => ({ value: id, label: [name, area].filter(Boolean).join(', ') })),
  });
}
