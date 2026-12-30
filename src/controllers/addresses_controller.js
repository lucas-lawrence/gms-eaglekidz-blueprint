const AddressesController = {
  /** Places that aren't someone's home, such as the church. Homes are on people's own pages. */
  index(request) {
    const places = Address.all().filter(({ place_type }) => place_type !== 'home').sort(byName_);
    return render_('addresses/index', { title: t_('addresses.places'), places });
  },

  /** Starts from the person who lives there, or from the list of places. */
  add(request) {
    if (!request.params.person) {
      if (!canOpenPage_('addresses')) return render_('errors/not_found', { title: t_('errors.notFound') });
      return render_('addresses/form', { title: t_('addresses.addPlace'), record: { place_type: 'church', country: APP.country }, person: null, sharedBy: [] });
    }
    const person = Person.find(request.params.person);
    if (!person || !canEditPerson_(person.id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('addresses/form', { title: t_('addresses.add'), record: { place_type: 'home', country: APP.country }, person, sharedBy: [] });
  },

  edit(request) {
    const record = Address.find(request.params.id);
    const people = record ? Person.where({ address_id: record.id }) : [];
    const person = people.find(({ id }) => id === request.params.person) || null;
    const isPlace = record && record.place_type !== 'home' && !request.params.person;
    const isAllowed = person ? canEditPerson_(person.id) && canChangeAddress_(record) : isPlace && canOpenPage_('addresses');
    if (!isAllowed) return render_('errors/not_found', { title: t_('errors.notFound') });
    const sharedBy = people.filter((someone) => someone !== person && canSeePerson_(someone.id)).map(({ name }) => name);
    return render_('addresses/form', { title: t_('addresses.edit'), record, person, sharedBy });
  },

  save(request) {
    const { id, person_id } = request.params;
    return withLock_(() => {
      const person = person_id ? Person.find(person_id) : null;
      requireAccess_(person_id ? person && canEditPerson_(person_id) : canOpenPage_('addresses'));
      // Someone who isn't an admin can only correct the home of the person they came from.
      if (id && !access_().isAdmin) requireAccess_(person.address_id === id && canChangeAddress_(Address.find(id)));
      const attributes = addressAttributes_(request.params);
      if (!access_().isAdmin && attributes.place_type !== 'home') throw validationError_('Address', { place_type: t_('problems.notAllowed') });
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

/** Addresses to pick in a form. A home nobody lives in any more is left out, such as a copy that was made by mistake. */
function addressesToChoose_(people, currentId) {
  const used = new Set([...people, ...ConnectGroup.all()].map(({ address_id }) => address_id));
  return Address.all().filter((address) => address.id === currentId
    || (canUseAddress_(address, people) && (address.place_type !== 'home' || used.has(address.id))));
}

/** The church's own places are for admins, even if someone lives there. */
function canChangeAddress_(address) {
  return access_().isAdmin || address.place_type === 'home';
}

/** Tidies the parts of an address from a form, and finds its region and point on the map. */
function addressAttributes_({ name, place_type, country, street, building, floor, unit, area, region, postal_code, point, notes }) {
  const known = knownArea_(country, area);
  const exact = point ? readPoint_(point) : null;
  if (point && !exact) throw validationError_('Address', { point: t_('problems.point') });
  const [latitude, longitude] = exact || (known ? known.middle : [null, null]);
  return {
    name, place_type, country, street, building, notes, latitude, longitude,
    location_is_exact: Boolean(exact),
    area: known ? known.area : tidyName_(area),
    region: hasRegions_(country) ? (known ? known.region : region) : '',
    floor: floorOrUnit_(floor, true),
    unit: floorOrUnit_(unit, false),
    postal_code: String(postal_code || '').replace(/\s/g, ''),
  };
}
