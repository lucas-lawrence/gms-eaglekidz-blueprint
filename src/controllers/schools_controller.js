const SchoolsController = {
  index() {
    const kids = {};
    Person.all().filter(({ type, status }) => type === 'kid' && status === 'active')
      .forEach(({ school_id }) => { kids[school_id] = (kids[school_id] || 0) + 1; });
    const schools = School.all().map((school) => ({ ...school, kids: kids[school.id] || 0 })).sort(byName_);
    return render_('schools/index', { title: t_('schools.title'), schools });
  },

  show(request) {
    const school = School.find(request.params.id);
    if (!school) return render_('errors/not_found', { title: t_('errors.notFound') });
    const labels = groupLabels_();
    const kids = Person.where({ school_id: school.id })
      .map((person) => ({ ...person, grade: currentGrade_(person), groups: labels[person.id] || [] }))
      .sort(byName_);
    return render_('schools/show', { title: school.name, school, kids, mapUrl: schoolMapUrl_(school) });
  },

  add() {
    return render_('schools/form', { title: t_('schools.add'), record: {}, others: [], names: unusedSchoolNames_() });
  },

  edit(request) {
    const school = School.find(request.params.id);
    if (!school) return render_('errors/not_found', { title: t_('errors.notFound') });
    const others = School.all().filter(({ id }) => id !== school.id).sort(byName_).map(({ id, name }) => ({ value: id, label: name }));
    return render_('schools/form', { title: t_('schools.edit'), record: school, others, names: unusedSchoolNames_() });
  },

  save(request) {
    const { id, name, year_starts, notes } = request.params;
    const attributes = { name: tidyName_(name), year_starts, notes };
    const school = id ? School.update(id, attributes) : School.create(attributes);
    return { message: id ? t_('common.changesSaved') : t_('schools.added', { name: school.name }), links: [viewSchool_(school), backToSchools_()] };
  },

  /** For the same school saved twice: moves every kid to the other one, then removes this one. */
  merge(request) {
    const { id, into_id } = request.params;
    return withLock_(() => {
      const school = School.find(id);
      if (!school) throw namedError_('RecordNotFound', 'School not found.');
      const other = into_id && into_id !== id ? School.find(into_id) : null;
      if (!other) throw validationError_('School', { into_id: t_('problems.required') });

      const kids = Person.where({ school_id: id });
      Person.updateAll(kids.map((kid) => [kid.id, { school_id: other.id }]));
      School.delete(id);
      return { message: t_('schools.merged', { name: school.name, other: other.name, count: kids.length }), links: [viewSchool_(other), backToSchools_()] };
    });
  },
};

/** Searches Google Maps for the school, in the church's country. */
function schoolMapUrl_({ name }) {
  return mapSearchUrl_([name, APP.country === 'other' ? '' : choiceLabel_('country', APP.country)].filter(Boolean).join(', '));
}

/** Removes extra spaces from a typed name. */
function tidyName_(name) {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function viewSchool_(school) {
  return { label: t_('schools.view', { name: school.name }), url: urlFor_('schools/show', { id: school.id }) };
}

function backToSchools_() {
  return { label: t_('schools.back'), url: urlFor_('schools') };
}
