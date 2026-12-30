const GraduationsController = {
  /** A list to tick, for graduating several kids at once. */
  index() {
    const labels = groupLabels_();
    const { choices } = Person.columns.class;
    const kids = Person.all().filter((person) => canGraduate_(person) && canEditPerson_(person.id))
      .map((person) => ({ ...person, grade: currentGrade_(person), ready: isReadyToGraduate_(person), groups: labels[person.id] || [], next: nextClass_(person.class) }))
      .sort((a, b) => Number(b.ready) - Number(a.ready) || choices.indexOf(a.class) - choices.indexOf(b.class) || byName_(a, b));
    return render_('graduations/index', { title: t_('graduations.several'), kids });
  },

  /** Shows what will happen to one kid before anything is saved. */
  add(request) {
    const everyone = Person.all();
    const person = everyone.find(({ id }) => id === request.params.person);
    if (!person || !canGraduate_(person) || !canEditPerson_(person.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const groups = ConnectGroup.all();
    const memberships = GroupMembership.all();
    const next = nextClass_(person.class);
    const nameOf = (id) => everyone.find((someone) => someone.id === id).name;
    const places = placesToDecide_(person, groups, memberships);
    return render_('graduations/new', {
      title: t_('graduations.title', { name: person.name }),
      person: { ...person, grade: currentGrade_(person) },
      next,
      ready: isReadyToGraduate_(person),
      leaving: groupsToLeave_(person, memberships).map(({ group_id }) => groupName_(groups.find(({ id }) => id === group_id))),
      places: places.map(({ field, role, group, others }) => ({
        field,
        label: t_(role === 'coach' ? 'graduations.whoCoaches' : 'graduations.whoLeads', { group: groupName_(group) }),
        options: [
          { value: 'keep', label: t_(next === 'aog' ? 'graduations.keepAsMinister' : 'graduations.keep', { name: person.name }) },
          ...(others.length ? [{ value: 'none', label: t_('graduations.onlyOther', { name: others.map(nameOf).join(', ') }) }] : []),
          ...(role === 'coach' ? [{ value: 'none', label: t_('graduations.noCoach') }] : []),
          ...peopleFor_(role, everyone, [person.id, ...others]).map(({ value, label }) => ({ value, label: t_('graduations.handOver', { name: label }) })),
        ],
      })),
      options: next === 'aog' ? null : groups
        .filter((group) => group.active && group.class === next && !places.some((place) => place.group.id === group.id))
        .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
        .map((group) => ({ value: group.id, label: groupName_(group) })),
      groupHint: places.length && !canJoinSeveral_(person) ? 'graduations.newGroupLeader' : 'graduations.newGroupHint',
    });
  },

  /** Graduates every ticked kid. All are checked first, so one mistake can't leave the rest half done. */
  create(request) {
    const { graduated_on: date, group_id } = request.params;
    const chosen = tickedPeople_(request.params);
    return withLock_(() => {
      requireAccess_(chosen.every(canEditPerson_));
      if (!chosen.length) throw namedError_('Refused', t_('groups.chooseSomeone'));
      if (!date) throw validationError_('Graduation', { graduated_on: t_('problems.required') });
      if (date > today_()) throw validationError_('Graduation', { graduated_on: t_('problems.future') });

      let everyone = Person.all();
      let memberships = GroupMembership.all();
      const groups = ConnectGroup.all();
      const graduations = Graduation.all();
      const newGroup = group_id ? groups.find(({ id }) => id === group_id) : null;
      if (group_id && !newGroup) throw validationError_('Graduation', { group_id: t_('problems.noMatch') });

      const { user } = currentRequest_;
      const plans = chosen.map((personId) => {
        const person = everyone.find(({ id }) => id === personId);
        if (!person) throw namedError_('RecordNotFound', 'Person not found.');
        const refuse = (problem) => namedError_('Refused', t_('memberships.refused', { name: person.name, problem }));
        const block = graduationBlock_(person);
        if (block) throw refuse(block);

        const decisions = readDecisions_(person, placesToDecide_(person, groups, memberships), chosen.length === 1 ? request.params : {}, everyone, refuse);
        const handedOver = decisions.filter(({ role, choice }) => role === 'leader' && choice !== 'keep');
        const leaving = [...groupsToLeave_(person, memberships), ...handedOver.map(({ membership }) => membership)];
        const dateProblem = graduationDateProblem_(person, date, leaving, graduations);
        // With one kid the problem is shown under the date. With several, it needs a name.
        if (dateProblem && chosen.length === 1) throw validationError_('Graduation', { graduated_on: dateProblem });
        if (dateProblem) throw refuse(t_('graduations.dateProblem', { problem: dateProblem }));

        const next = nextClass_(person.class);
        const isMinister = next === 'aog' && decisions.some(({ choice }) => choice === 'keep');
        const changes = graduatedAttributes_(person, date, isMinister);
        checkGraduate_(person, changes, refuse);
        const graduation = {
          person_id: person.id, class: person.class, next_class: next, graduated_on: date, recorded_by_id: user ? user.id : null,
        };
        Graduation.check(graduation);

        const ending = [...leaving];
        const starting = [];
        memberships = memberships.filter((membership) => !leaving.includes(membership));
        everyone = everyone.map((other) => (other.id === person.id ? { ...person, ...changes } : other));
        const join = (someone, group, role) => {
          const plan = planJoinOn_({ person: someone, group, role, date, everyone, memberships });
          ending.push(...plan.ending);
          starting.push(...plan.starting);
          ({ memberships } = plan);
        };
        handedOver.filter(({ successor }) => successor).forEach(({ successor, group }) => join(successor, group, 'leader'));
        if (newGroup) {
          if (decisions.some(({ role, choice }) => role === 'leader' && choice === 'keep') && !canJoinSeveral_(person)) {
            throw validationError_('Graduation', { group_id: t_('problems.keepsLeading') });
          }
          join({ ...person, ...changes }, newGroup, 'member');
        }
        const coaches = decisions.filter(({ role, choice }) => role === 'coach' && choice !== 'keep')
          .map(({ group, successor }) => [group.id, { coach_id: successor ? successor.id : null }]);
        return { person, next, isMinister, changes, graduation, ending, starting, coaches };
      });

      // First out of the old CGs, then the new class, because a CG only accepts its own class.
      savePlans_(plans.map(({ ending }) => ({ ending, starting: [] })), date);
      ConnectGroup.updateAll(plans.flatMap(({ coaches }) => coaches));
      Person.updateAll(plans.map(({ person, changes }) => [person.id, changes]));
      Graduation.createAll(plans.map(({ graduation }) => graduation));
      savePlans_(plans.map(({ starting }) => ({ ending: [], starting })), date);

      const back = { label: t_('people.back'), url: urlFor_('people') };
      if (plans.length > 1) {
        return {
          message: t_('graduations.savedSeveral', { count: plans.length }),
          links: [{ label: t_('groups.title'), url: urlFor_('groups') }, { label: t_('graduations.more'), url: urlFor_('graduations') }, back],
        };
      }
      const [{ person, next, isMinister }] = plans;
      refreshAccess_();
      const isWithoutGroup = next !== 'aog' && !memberships.some((own) => isCurrent_(own) && own.person_id === person.id);
      const message = { true: 'graduations.savedMinister', false: next === 'aog' ? 'graduations.savedAog' : 'graduations.saved' }[isMinister];
      return {
        message: t_(message, { name: person.name, class: choiceLabel_('next_class', next) }),
        links: [
          ...(isWithoutGroup && canPlacePerson_(person.id) ? [{ label: t_('memberships.add'), url: urlFor_('memberships/new', { person: person.id }) }] : []),
          ...(canSeePerson_(person.id) ? [{ label: t_('people.view'), url: urlFor_('people/show', { id: person.id }) }] : []),
          back,
        ],
      };
    });
  },
};

/**
 * Reads who leads or coaches each CG next: 'keep', 'none' or a person's id. The
 * list for several kids has no such fields. There a kid keeps leading in the next
 * class, but AOG needs a decision, so that kid has to be graduated alone.
 */
function readDecisions_(person, places, params, everyone, refuse) {
  const isAog = nextClass_(person.class) === 'aog';
  return places.map((place) => {
    const answer = params[place.field];
    if (answer === undefined && !isAog) return { ...place, choice: 'keep' };
    if (answer === undefined) throw refuse(t_('problems.decideFirst', { group: groupName_(place.group) }));
    if (answer === 'keep') return { ...place, choice: 'keep' };

    requireAccess_(canEditGroup_(place.group.id));
    const invalid = (problem) => validationError_('Graduation', { [place.field]: problem });
    if (answer === 'none' && (place.role === 'coach' || place.others.length)) return { ...place, choice: 'none' };
    if (!answer || answer === 'none') throw invalid(t_('problems.required'));
    const isAllowed = peopleFor_(place.role, everyone, [person.id, ...place.others]).some(({ value }) => value === answer);
    if (!isAllowed) throw invalid(t_('problems.noMatch'));
    return { ...place, choice: answer, successor: everyone.find(({ id }) => id === answer) };
  });
}

/** Like planJoin_, but shows a problem with the date under this form's own date field. */
function planJoinOn_(options) {
  try {
    return planJoin_(options);
  } catch (error) {
    if (error.name !== 'ValidationError') throw error;
    throw validationError_('Graduation', { graduated_on: Object.values(error.errors)[0] });
  }
}

/** Finds other problems with a kid's record, such as a missing date of birth, before anything is saved. */
function checkGraduate_(person, changes, refuse) {
  try {
    Person.check(changes, person);
  } catch (error) {
    if (error.name !== 'ValidationError') throw error;
    // Still being in a CG is expected here, because they leave it when this is saved.
    const [column] = Object.keys(error.errors).filter((name) => !['class', 'status'].includes(name));
    if (column) throw refuse(`${t_(`columns.${column.replace(/_id$/, '')}`)} ${error.errors[column]}`);
  }
}
