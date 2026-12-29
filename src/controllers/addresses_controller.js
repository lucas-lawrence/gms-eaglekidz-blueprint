const AddressesController = {
  /** Places that aren't someone's home, such as the church. Homes are on people's own pages. */
  index(request) {
    const places = Address.all().filter(({ place_type }) => place_type !== 'home').sort(byName_);
    return render_('addresses/index', { title: t_('addresses.places'), places });
  },

  /** Starts from the person who lives there, or from the list of places. */
  add(request) {
    if (!request.params.person) {
      return render_('addresses/form', { title: t_('addresses.addPlace'), record: { place_type: 'church', country: 'singapore' }, person: null, sharedBy: [] });
    }
    const person = Person.find(request.params.person);
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('addresses/form', { title: t_('addresses.add'), record: { place_type: 'home', country: 'singapore' }, person, sharedBy: [] });
  },

  edit(request) {
    const record = Address.find(request.params.id);
    const people = record ? Person.where({ address_id: record.id }) : [];
    const person = people.find(({ id }) => id === request.params.person) || null;
    const isPlace = record && record.place_type !== 'home' && !request.params.person;
    if (!person && !isPlace) return render_('errors/not_found', { title: t_('errors.notFound') });
    const sharedBy = people.filter((someone) => someone !== person).map(({ name }) => name);
    return render_('addresses/form', { title: t_('addresses.edit'), record, person, sharedBy });
  },

  save(request) {
    const { id, person_id } = request.params;
    return withLock_(() => {
      const person = person_id ? Person.find(person_id) : null;
      if (person_id && !person) throw namedError_('RecordNotFound', 'Person not found.');
      const attributes = addressAttributes_(request.params);
      // A home has to belong to someone, or nobody could find it again.
      if (!person && attributes.place_type === 'home') throw validationError_('Address', { place_type: t_('problems.homeNeedsPerson') });
      const address = id ? Address.update(id, attributes) : Address.create(attributes);
      if (!id && person) Person.update(person.id, { address_id: address.id });
      return {
        message: t_(id ? 'common.changesSaved' : 'addresses.added'),
        links: person ? [backToPerson_(person)] : [{ label: t_('addresses.backToPlaces'), url: urlFor_('addresses') }, backToGroups_()],
      };
    });
  },
};

/** Tidies the parts of an address from a form, and finds its region and point on the map. */
function addressAttributes_({ name, place_type, country, street, building, floor, unit, area, region, postal_code, point, notes }) {
  const inSingapore = country === 'singapore';
  const known = inSingapore ? knownArea_(area) : null;
  const exact = point ? readPoint_(point) : null;
  if (point && !exact) throw validationError_('Address', { point: t_('problems.point') });
  const [latitude, longitude] = exact || (known ? known.middle : [null, null]);
  return {
    name, place_type, country, street, building, notes, latitude, longitude,
    location_is_exact: Boolean(exact),
    area: known ? known.area : area,
    region: known ? known.region : (inSingapore ? region : ''),
    floor: floorOrUnit_(floor, true),
    unit: floorOrUnit_(unit, false),
    postal_code: String(postal_code || '').replace(/\s/g, ''),
  };
}
