/** The dates a CG multiplied. Whoever can change the CG can change these. */
const MultiplicationsController = {
  add(request) {
    const group = ConnectGroup.find(request.params.group);
    if (!group || !canEditGroup_(group.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showMultiplicationForm_({ group_id: group.id }, group);
  },

  edit(request) {
    const record = Multiplication.find(request.params.id);
    if (!record || !canEditGroup_(record.group_id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showMultiplicationForm_(record, ConnectGroup.find(record.group_id));
  },

  save(request) {
    const { id, group_id, new_group_id, multiplied_on } = request.params;
    return withLock_(() => {
      const previous = id ? Multiplication.find(id) : null;
      const group = ConnectGroup.find(previous ? previous.group_id : group_id);
      requireAccess_(group && canEditGroup_(group.id) && (previous || !id));
      const isNew = new_group_id && !(previous && previous.new_group_id === new_group_id);
      if (isNew && !canSeeGroup_(new_group_id)) throw validationError_('Multiplication', { new_group_id: t_('problems.noMatch') });
      const attributes = { group_id: group.id, new_group_id, multiplied_on };
      if (previous) Multiplication.update(id, attributes);
      else Multiplication.create(attributes);
      return { message: t_(previous ? 'common.changesSaved' : 'multiplications.added'), links: [viewGroup_(group), backToGroups_()] };
    });
  },

  remove(request) {
    return withLock_(() => {
      const record = Multiplication.find(request.params.id);
      requireAccess_(record && canEditGroup_(record.group_id));
      Multiplication.delete(record.id);
      return { message: t_('multiplications.removed'), links: [viewGroup_(ConnectGroup.find(record.group_id)), backToGroups_()] };
    });
  },
};

function showMultiplicationForm_(record, group) {
  return render_('multiplications/form', {
    title: t_(record.id ? 'multiplications.edit' : 'multiplications.add'),
    record,
    group,
    groups: groupOptions_(({ id }) => id !== group.id && (canSeeGroup_(id) || id === record.new_group_id)),
  });
}

/** CGs to choose from in a form, by code. */
function groupOptions_(isAllowed) {
  return ConnectGroup.all().filter(isAllowed)
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
    .map((group) => ({ value: group.id, label: groupName_(group) }));
}
