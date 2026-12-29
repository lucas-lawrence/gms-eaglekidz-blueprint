/** The columns that apply to each type of person, in the order they are shown. */
const PERSON_COLUMNS_ = {
  kid: ['name', 'born_on', 'gender', 'whatsapp', 'address_id', 'school', 'grade', 'class', 'position', 'followed_up_by_id', 'nij', 'water_baptised', 'water_baptised_on', 'holy_spirit_baptised', 'status', 'notes'],
  minister: ['name', 'born_on', 'gender', 'whatsapp', 'address_id', 'position', 'followed_up_by_id', 'nij', 'water_baptised', 'water_baptised_on', 'holy_spirit_baptised', 'status', 'notes'],
  adult: ['name', 'gender', 'whatsapp', 'address_id', 'notes'],
};

const PeopleController = {
  /** Kids and ministers. Parents and other adults have their own list. */
  index(request) {
    const everyone = Person.all();
    const names = Object.fromEntries(everyone.map(({ id, name }) => [id, name]));
    const mainGuardians = {};
    Guardianship.all().filter(({ main }) => main).forEach((link) => { mainGuardians[link.kid_id] = names[link.guardian_id]; });
    const addresses = Object.fromEntries(Address.all().map((address) => [address.id, address]));
    const people = everyone
      .filter(({ type }) => type !== 'adult')
      .map((person) => {
        const { area = '', region = '' } = addresses[person.address_id] || {};
        return { ...person, guardian: mainGuardians[person.id] || '', area, region };
      })
      .sort(byName_);
    return render_('people/index', { title: t_('people.title'), people });
  },

  adults(request) {
    const everyone = Person.all();
    const names = Object.fromEntries(everyone.map(({ id, name }) => [id, name]));
    const kids = {};
    Guardianship.all().forEach((link) => { (kids[link.guardian_id] = kids[link.guardian_id] || []).push(names[link.kid_id]); });
    const people = everyone
      .filter(({ type }) => type === 'adult')
      .map((person) => ({ ...person, kids: (kids[person.id] || []).join(', ') }))
      .sort(byName_);
    return render_('people/adults', { title: t_('people.adults'), people });
  },

  show(request) {
    const everyone = Person.all();
    const byId = Object.fromEntries(everyone.map((person) => [person.id, person]));
    const person = hasOwn_(byId, request.params.id) ? byId[request.params.id] : null;
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });

    const links = Guardianship.all();
    const columns = PERSON_COLUMNS_[person.type].filter((column) => !['name', 'address_id'].includes(column));
    if (person.status_on) columns.splice(columns.indexOf('status') + 1, 0, 'status_on');
    const rows = recordRows_(Person, person, columns);
    if (person.born_on) {
      const age = { label: t_('columns.age'), value: String(yearsBetween_(person.born_on, today_())) };
      rows.splice(columns.indexOf('born_on') + 1, 0, age);
    }
    return render_('people/show', {
      title: person.name,
      person,
      rows,
      address: person.address_id ? Address.find(person.address_id) : null,
      guardians: links.filter((link) => link.kid_id === person.id && byId[link.guardian_id])
        .map((link) => ({ ...link, person: byId[link.guardian_id] }))
        .sort((a, b) => Number(b.main) - Number(a.main)),
      kids: links.filter((link) => link.guardian_id === person.id && byId[link.kid_id])
        .map((link) => ({ ...link, person: byId[link.kid_id] })),
    });
  },

  add(request) {
    const type = personType_(request.params.type) || 'kid';
    return showPersonForm_({ status: 'active', position: 'simpatisan' }, type);
  },

  edit(request) {
    const person = Person.find(request.params.id);
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });
    return showPersonForm_(person, personType_(request.params.type) || person.type);
  },

  /** Adds a person, or changes one if the form sent an id. */
  save(request) {
    const { id } = request.params;
    const type = personType_(request.params.type);
    if (!type) throw namedError_('Refused', t_('people.chooseType'));
    const previous = id ? Person.find(id) : null;
    if (id && !previous) throw namedError_('RecordNotFound', 'Person not found.');
    if (previous && type === 'adult' && Person.where({ followed_up_by_id: id }).length) {
      throw namedError_('Refused', t_('people.stillFollowsUp'));
    }

    // Values that don't apply to this type are emptied, such as a minister's grade.
    const attributes = { type };
    PERSON_COLUMNS_.kid.forEach((column) => {
      attributes[column] = PERSON_COLUMNS_[type].includes(column) ? request.params[column] : null;
    });
    // The parents' form has no date of birth or status, so those stay as they are.
    if (type === 'adult') {
      attributes.status = previous ? previous.status : 'active';
      attributes.born_on = previous ? previous.born_on : null;
    }
    if (!previous && !attributes.class && type === 'kid' && attributes.grade) attributes.class = usualClass_(attributes.grade);
    if (attributes.status !== (previous ? previous.status : 'active')) attributes.status_on = today_();

    const person = previous ? Person.update(id, attributes) : Person.create(attributes);
    const view = { label: t_('people.view'), url: urlFor_('people/show', { id: person.id }) };
    const back = { label: t_('people.back'), url: urlFor_(person.type === 'adult' ? 'people/adults' : 'people') };
    if (previous) return { message: t_('common.changesSaved'), links: [view, back] };
    const next = person.type === 'kid' ? [{ label: t_('guardians.add'), url: urlFor_('guardians/new', { kid: person.id }) }] : [];
    return {
      message: t_('people.added', { name: person.name }),
      links: [...next, view, back, { label: t_('common.addAnother'), url: urlFor_('people/new', { type: person.type }) }],
    };
  },
};

function byName_(a, b) {
  return String(a.name).localeCompare(String(b.name));
}

/** Returns the type if it is one of the known ones, or null. */
function personType_(type) {
  return Person.columns.type.choices.includes(type) ? type : null;
}

function showPersonForm_(record, type) {
  const lowest = POSITIONS_.indexOf('sponsor');
  const leaders = type === 'adult' ? [] : Person.all()
    .filter((person) => person.id !== record.id && POSITIONS_.indexOf(person.position) >= lowest && person.status !== 'left')
    .sort(byName_)
    .map((person) => ({ value: person.id, label: `${person.name} (${choiceLabel_('position', person.position)})` }));
  return render_('people/form', {
    title: t_(record.id ? 'people.edit' : 'people.add'),
    record,
    type,
    leaders,
    addresses: Address.all().sort(byName_).map((address) => ({ value: address.id, label: [address.name, address.street || address.area || choiceLabel_('region', address.region)].filter(Boolean).join(', ') })),
    typeLinks: choicesFor_(Person, 'type').map(({ value, label }) => ({
      label,
      isCurrent: value === type,
      url: urlFor_(record.id ? 'people/edit' : 'people/new', record.id ? { id: record.id, type: value } : { type: value }),
    })),
  });
}
