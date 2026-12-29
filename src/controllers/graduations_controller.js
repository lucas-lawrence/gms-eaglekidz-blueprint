const GraduationsController = {
  /** A list to tick, for graduating several kids at once. */
  index() {
    const labels = groupLabels_();
    const { choices } = Person.columns.class;
    const kids = Person.all().filter(canGraduate_)
      .map((person) => ({ ...person, ready: isReadyToGraduate_(person), groups: labels[person.id] || [], next: nextClass_(person.class) }))
      .sort((a, b) => Number(b.ready) - Number(a.ready) || choices.indexOf(a.class) - choices.indexOf(b.class) || byName_(a, b));
    return render_('graduations/index', { title: t_('graduations.several'), kids });
  },

  /** Shows what will happen to one kid before anything is saved. */
  add(request) {
    const person = Person.find(request.params.person);
    if (!person || !canGraduate_(person)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const groups = ConnectGroup.all();
    const memberships = GroupMembership.all();
    const next = nextClass_(person.class);
    const nameOf = ({ group_id }) => groupName_(groups.find(({ id }) => id === group_id));
    const leaving = groupsToLeave_(person, memberships);
    const staying = memberships.filter((own) => isCurrent_(own) && own.person_id === person.id && !leaving.includes(own));
    // Someone who leads a CG only attends that one, so they don't choose a new CG.
    const canJoin = next !== 'aog' && (!staying.length || canJoinSeveral_(person));
    return render_('graduations/new', {
      title: t_('graduations.title', { name: person.name }),
      person,
      next,
      ready: isReadyToGraduate_(person),
      block: graduationBlock_(person, groups, memberships),
      leaving: leaving.map(nameOf),
      staying: staying.map(nameOf),
      options: !canJoin ? null : groups
        .filter((group) => group.active && group.class === next && !staying.some(({ group_id }) => group_id === group.id))
        .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
        .map((group) => ({ value: group.id, label: groupName_(group) })),
    });
  },

  /** Graduates every ticked kid. All are checked first, so one mistake can't leave the rest half done. */
  create(request) {
    const { graduated_on: date, group_id } = request.params;
    const chosen = tickedPeople_(request.params);
    return withLock_(() => {
      if (!chosen.length) throw namedError_('Refused', t_('groups.chooseSomeone'));
      if (!date) throw validationError_('Graduation', { graduated_on: t_('problems.required') });
      if (date > today_()) throw validationError_('Graduation', { graduated_on: t_('problems.future') });

      const everyone = Person.all();
      const groups = ConnectGroup.all();
      const graduations = Graduation.all();
      let memberships = GroupMembership.all();
      const newGroup = group_id ? groups.find(({ id }) => id === group_id) : null;
      if (group_id && !newGroup) throw validationError_('Graduation', { group_id: t_('problems.noMatch') });

      const { user } = currentRequest_;
      const plans = chosen.map((personId) => {
        const person = everyone.find(({ id }) => id === personId);
        if (!person) throw namedError_('RecordNotFound', 'Person not found.');
        const refuse = (problem) => namedError_('Refused', t_('memberships.refused', { name: person.name, problem }));
        const block = graduationBlock_(person, groups, memberships);
        if (block) throw refuse(block);

        const leaving = groupsToLeave_(person, memberships);
        const dateProblem = graduationDateProblem_(person, date, leaving, graduations);
        // With one kid the problem is shown under the date. With several, it needs a name.
        if (dateProblem && chosen.length === 1) throw validationError_('Graduation', { graduated_on: dateProblem });
        if (dateProblem) throw refuse(t_('graduations.dateProblem', { problem: dateProblem }));

        const changes = graduatedAttributes_(person, date);
        checkGraduate_(person, changes, refuse);
        const graduation = {
          person_id: person.id, class: person.class, next_class: nextClass_(person.class), graduated_on: date, recorded_by_id: user ? user.id : null,
        };
        Graduation.check(graduation);
        memberships = memberships.filter((membership) => !leaving.includes(membership));

        let joining = { ending: [], starting: [] };
        if (newGroup) {
          joining = planJoin_({ person: { ...person, ...changes }, group: newGroup, role: 'member', date, everyone: everyone.map((other) => (other.id === person.id ? { ...person, ...changes } : other)), memberships });
          memberships = joining.memberships;
        }
        return { person, changes, graduation, joining: { starting: joining.starting, ending: [...leaving, ...joining.ending] } };
      });

      // First out of the old CG, then the new class, because a CG only accepts its own class.
      savePlans_(plans.map(({ joining }) => ({ ending: joining.ending, starting: [] })), date);
      Person.updateAll(plans.map(({ person, changes }) => [person.id, changes]));
      Graduation.createAll(plans.map(({ graduation }) => graduation));
      savePlans_(plans.map(({ joining }) => ({ ending: [], starting: joining.starting })), date);

      const back = { label: t_('people.back'), url: urlFor_('people') };
      if (plans.length > 1) {
        return {
          message: t_('graduations.savedSeveral', { count: plans.length }),
          links: [{ label: t_('groups.title'), url: urlFor_('groups') }, { label: t_('graduations.more'), url: urlFor_('graduations') }, back],
        };
      }
      const [{ person }] = plans;
      const next = nextClass_(person.class);
      const isWithoutGroup = next !== 'aog' && !memberships.some((own) => isCurrent_(own) && own.person_id === person.id);
      return {
        message: t_(next === 'aog' ? 'graduations.savedAog' : 'graduations.saved', { name: person.name, class: choiceLabel_('next_class', next) }),
        links: [
          ...(isWithoutGroup ? [{ label: t_('memberships.add'), url: urlFor_('memberships/new', { person: person.id }) }] : []),
          { label: t_('people.view'), url: urlFor_('people/show', { id: person.id }) },
          back,
        ],
      };
    });
  },
};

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
