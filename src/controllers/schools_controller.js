const SchoolsController = {
  index() {
    const kids = {};
    Person.all().filter(({ type, status }) => type === 'kid' && status === 'active')
      .forEach(({ school_id }) => { kids[school_id] = (kids[school_id] || 0) + 1; });
    const schools = School.all().map((school) => ({ ...school, kids: kids[school.id] || 0 })).sort(byName_);
    return render_('schools/index', { title: t_('schools.title'), schools, fixes: schoolFixes_() });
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
    // When editing, the name is kept as typed, so there is always a way to have it differently.
    const attributes = { name: id ? tidyName_(name) : properSchoolName_(name), year_starts, notes };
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

      const count = moveKids_({ [id]: other.id });
      School.delete(id);
      return { message: t_('schools.merged', { name: school.name, other: other.name, count }), links: [viewSchool_(other), backToSchools_()] };
    });
  },

  /** Gives the ticked schools their official names and capital letters. Fields: `fix:<id>` is the tick and `name:<id>` the name that was shown. */
  tidy({ params }) {
    const ids = Object.keys(params).filter((key) => key.startsWith('fix:') && String(params[key]) === 'true').map((key) => key.slice(4));
    if (!ids.length) throw namedError_('Refused', t_('schools.noneTicked'));
    return withLock_(() => {
      const fixes = schoolFixes_().filter(({ school }) => ids.includes(school.id));
      // Only what the visitor saw and agreed to.
      if (fixes.length !== ids.length || fixes.some(({ school, name }) => params[`name:${school.id}`] !== name)) throw namedError_('Refused', t_('schools.changedMeanwhile'));

      const keep = {}; // The school that has, or gets, each official name.
      const renamed = [];
      const moves = {};
      fixes.forEach(({ school, name, into }) => {
        if (into && !ids.includes(into.id)) keep[name] = into.id;
        if (keep[name]) {
          moves[school.id] = keep[name];
        } else {
          keep[name] = school.id;
          renamed.push([school.id, { name }]);
        }
      });
      School.updateAll(renamed);
      moveKids_(moves);
      School.deleteAll(Object.keys(moves));
      return { message: t_('schools.tidied', { count: fixes.length }), links: [backToSchools_()] };
    });
  },
};

/** Moves every kid from one school to another: { fromId: toId }. Returns how many moved. */
function moveKids_(moves) {
  const kids = Person.all().filter(({ school_id }) => hasOwn_(moves, school_id));
  Person.updateAll(kids.map((kid) => [kid.id, { school_id: moves[kid.school_id] }]));
  return kids.length;
}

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
