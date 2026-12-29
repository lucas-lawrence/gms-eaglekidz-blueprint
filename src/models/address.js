/**
 * A place, such as a kid's home or the church office. Siblings share one, so it
 * is corrected in one place. Not everyone shares their full address, so knowing
 * only the area or region is enough.
 */
const Address = defineModel_('Address', {
  columns: {
    name: { type: 'string', required: true },
    place_type: { type: 'string', required: true, default: 'home', choices: ['home', 'church', 'church_office', 'other'] },
    country: { type: 'string', required: true, choices: Object.keys(COUNTRIES) },
    area: { type: 'string' },
    region: { type: 'string', choices: ['north', 'north_east', 'east', 'west', 'central'] },
    street: { type: 'string' },
    building: { type: 'string' },
    floor: { type: 'string', pattern: /^[A-Z0-9]{1,4}$/ },
    unit: { type: 'string', pattern: /^[A-Z0-9/]{1,8}$/ },
    postal_code: { type: 'string' },
    // Either the exact place, or the middle of the area.
    latitude: { type: 'number' },
    longitude: { type: 'number' },
    location_is_exact: { type: 'boolean', default: false },
    notes: { type: 'string' },
  },

  validate(address) {
    if (!['area', 'region', 'street', 'postal_code'].some((column) => address[column])) return { area: t_(hasRegions_(address.country) ? 'problems.areaNeeded' : 'problems.areaOrStreet') };
    if (address.region && !hasRegions_(address.country)) return { region: t_('problems.singaporeOnly') };
    const digits = COUNTRIES[address.country].postalCodeDigits;
    if (digits && address.postal_code && !new RegExp(`^\\d{${digits}}$`).test(address.postal_code)) {
      return { postal_code: t_('problems.postalCode', { digits }) };
    }
    return {};
  },
});

/** The regions, from North to Central, are Singapore's. */
function hasRegions_(country) {
  return country === 'singapore';
}

/** The areas the app knows in a country, or {}. */
function knownAreas_(country) {
  const { areas } = (hasOwn_(COUNTRIES, country) && COUNTRIES[country]) || {};
  return areas ? areas() : {};
}

/** Finds a known area however it was typed: 'toa payoh' -> { area: 'Toa Payoh', region: 'central', middle: [1.3367, 103.861] }. */
function knownArea_(country, text) {
  const areas = knownAreas_(country);
  const key = nameKey_(text);
  const area = Object.keys(areas).find((name) => nameKey_(name) === key);
  return area ? { area, ...areas[area] } : null;
}

/** The region of each area the app knows: { 'Toa Payoh': 'central' }. */
function regionsByArea_(country) {
  return Object.fromEntries(Object.entries(knownAreas_(country)).map(([area, { region }]) => [area, region]));
}

/**
 * The areas to choose from in the church's own country, or [] if the app has no
 * list for it. An area that was typed before the list existed stays a choice.
 */
function areaOptions_({ country, area }) {
  const names = Object.keys(knownAreas_(APP.country));
  if (!names.length) return [];
  if (area && country === APP.country && !names.includes(area)) names.push(area);
  return names.sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name }));
}

/** Areas to suggest where there is no list: the ones typed before. */
function areaSuggestions_() {
  const names = Address.all().filter(({ country, area }) => area && !knownArea_(country, area)).map(({ area }) => area);
  return Array.from(new Map(names.map((name) => [nameKey_(name), name])).values()).sort((a, b) => a.localeCompare(b));
}

/** Gives a floor or unit one format: '#5' -> '05', '12a' -> '12A'. */
function floorOrUnit_(value, isFloor) {
  const text = String(value || '').replace(/[#\s]/g, '').toUpperCase();
  return isFloor && /^\d$/.test(text) ? `0${text}` : text;
}

/** '#05-123', or only the part that is known. */
function unitText_({ floor, unit }) {
  if (floor && unit) return `#${floor}-${unit}`;
  if (floor) return t_('addresses.onFloor', { floor });
  return unit ? t_('addresses.onUnit', { unit }) : '';
}

/** The whole address on one line. */
function addressText_(address) {
  const country = address.country === 'other' ? '' : choiceLabel_('country', address.country);
  const end = [country, address.postal_code].filter(Boolean).join(' ');
  // The area already says which region it is.
  const area = address.area || choiceLabel_('region', address.region);
  return [address.street, unitText_(address), address.building, area, end].filter(Boolean).join(', ');
}

/** Reads a point copied from Google Maps, such as '1.3521, 103.8198'. */
function readPoint_(text) {
  const [, latitude, longitude] = String(text).match(/^\s*\(?(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\)?\s*$/) || [];
  const isPoint = latitude !== undefined && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return isPoint ? [Number(latitude), Number(longitude)] : null;
}

/** Opens the address in Google Maps, at the exact point if there is one. */
function mapUrl_(address) {
  // The unit is left out, because Maps finds buildings and not homes inside them.
  const place = address.location_is_exact
    ? `${address.latitude},${address.longitude}`
    : addressText_({ ...address, floor: '', unit: '' });
  return mapSearchUrl_(place);
}

/** Searches Google Maps for any text. This needs no Google account or key. */
function mapSearchUrl_(text) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
}
