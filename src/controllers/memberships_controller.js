const MembershipsController = {
  /** Puts one person in a CG, starting from their own page. */
  add(request) {
    const person = Person.find(request.params.person);
    if (!person || person.type === 'adult' || !canPlacePerson_(person.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const groups = ConnectGroup.all();
    const own = GroupMembership.where({ person_id: person.id }).filter(isCurrent_);
    const options = groups
      .filter((group) => group.active && !own.some(({ group_id }) => group_id === group.id))
      .filter((group) => person.type === 'minister' || group.class === person.class)
      .filter((group) => canMoveInto_(person.id, group.id))
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((group) => ({ value: group.id, label: `${groupName_(group)} (${choiceLabel_('class', group.class)})` }));
    const leaving = canJoinSeveral_(person) ? null : groups.find((group) => own.some(({ group_id }) => group_id === group.id));
    return render_('memberships/new', { title: t_(leaving ? 'memberships.move' : 'memberships.add'), person, options, leaving });
  },

  create(request) {
    const { person_id, group_id, started_on } = request.params;
    return withLock_(() => {
      const everyone = Person.all();
      const person = everyone.find(({ id }) => id === person_id);
      requireAccess_(person && canPlacePerson_(person_id));
      const group = ConnectGroup.find(group_id);
      const errors = {};
      if (!group) errors.group_id = t_('problems.required');
      if (!started_on) errors.started_on = t_('problems.required');
      if (group && !canMoveInto_(person_id, group_id)) errors.group_id = t_('problems.noMatch');
      if (Object.keys(errors).length) throw validationError_('GroupMembership', errors);

      savePlan_(planJoin_({ person, group, role: 'member', date: started_on, everyone, memberships: GroupMembership.all() }), started_on);
      return { message: t_('memberships.added', { name: person.name, group: groupName_(group) }), links: placeLinks_(person, group) };
    });
  },

  edit(request) {
    const membership = GroupMembership.find(request.params.id);
    if (!membership || !isCurrent_(membership) || !canEditGroup_(membership.group_id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('memberships/end', {
      title: t_('memberships.end'), membership, person: Person.find(membership.person_id), group: ConnectGroup.find(membership.group_id),
    });
  },

  /** Ends a membership. The row stays, so the CG's history is complete. */
  end(request) {
    const { id, ended_on } = request.params;
    return withLock_(() => {
      const membership = GroupMembership.find(id);
      requireAccess_(membership && isCurrent_(membership) && canEditGroup_(membership.group_id));
      if (!ended_on) throw validationError_('GroupMembership', { ended_on: t_('problems.required') });
      if (membership.role === 'leader' && leadersOf_(membership.group_id, GroupMembership.all()).length === 1) {
        throw lastLeaderError_(Person.find(membership.person_id).name, membership.group_id);
      }
      GroupMembership.update(id, { ended_on });
      return {
        message: t_('memberships.ended'),
        links: placeLinks_(Person.find(membership.person_id), ConnectGroup.find(membership.group_id)),
      };
    });
  },
};

/** Links to a person and a CG after a change, without those the user can't open any more. */
function placeLinks_(person, group) {
  refreshAccess_();
  return [
    ...(canSeePerson_(person.id) ? [backToPerson_(person)] : []),
    ...(canSeeGroup_(group.id) ? [viewGroup_(group)] : []),
    backToGroups_(),
  ];
}
