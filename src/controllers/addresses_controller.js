const AddressesController = {
  /** A new address always starts from the person who lives there. */
  add(request) {
    const person = Person.find(request.params.person);
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });
    return render_('addresses/form', { title: t_('addresses.add'), record: { place_type: 'home', country: 'singapore' }, person, sharedBy: [] });
  },

  edit(request) {
    const record = Address.find(request.params.id);
    const people = record ? Person.where({ address_id: record.id }) : [];
    const person = people.find(({ id }) => id === request.params.person);
    if (!person) return render_('errors/not_found', { title: t_('errors.notFound') });
    const sharedBy = people.filter(({ id }) => id !== person.id).map(({ name }) => name);
    return render_('addresses/form', { title: t_('addresses.edit'), record, person, sharedBy });
  },

  save(request) {
    const { id, person_id } = request.params;
    return withLock_(() => {
      const person = Person.find(person_id);
      if (!person) throw namedError_('RecordNotFound', 'Person not found.');
      const attributes = addressAttributes_(request.params);
      if (id) Address.update(id, attributes);
      else Person.update(person.id, { address_id: Address.create(attributes).id });
      return { message: t_(id ? 'common.changesSaved' : 'addresses.added'), links: [backToPerson_(person)] };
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
