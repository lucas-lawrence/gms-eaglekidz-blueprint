const MinistriesController = {
  index() {
    const active = new Set(Person.where({ status: 'active' }).map(({ id }) => id));
    const people = {};
    MinistryMembership.all().filter(({ person_id }) => active.has(person_id))
      .forEach(({ ministry_id }) => { people[ministry_id] = (people[ministry_id] || 0) + 1; });
    const ministries = Ministry.all().map((ministry) => ({ ...ministry, people: people[ministry.id] || 0 }));
    return render_('ministries/index', { title: t_('ministries.title'), ministries });
  },

  show(request) {
    const ministry = Ministry.find(request.params.id);
    if (!ministry) return render_('errors/not_found', { title: t_('errors.notFound') });
    const members = new Set(MinistryMembership.where({ ministry_id: ministry.id }).map(({ person_id }) => person_id));
    const labels = groupLabels_();
    const people = Person.all().filter(({ id }) => members.has(id))
      .map((person) => ({ ...person, groups: labels[person.id] || [] }))
      .sort((a, b) => Number(a.status !== 'active') - Number(b.status !== 'active') || byName_(a, b));
    return render_('ministries/show', { title: ministry.name, ministry, people });
  },

  add() {
    return render_('ministries/form', { title: t_('ministries.add'), record: { active: true } });
  },

  edit(request) {
    const ministry = Ministry.find(request.params.id);
    if (!ministry) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('ministries/form', { title: t_('ministries.edit'), record: ministry });
  },

  save(request) {
    const { id, name, ministers_only, active } = request.params;
    const attributes = { name: tidyName_(name), ministers_only, active };
    const ministry = id ? Ministry.update(id, attributes) : Ministry.create(attributes);
    return {
      message: id ? t_('common.changesSaved') : t_('ministries.added', { name: ministry.name }),
      links: [
        { label: t_('ministries.view', { name: ministry.name }), url: urlFor_('ministries/show', { id: ministry.id }) },
        { label: t_('ministries.back'), url: urlFor_('ministries') },
      ],
    };
  },
};
