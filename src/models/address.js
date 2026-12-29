/** How many digits a postal code has in each country. */
const POSTAL_CODE_DIGITS_ = { singapore: 6, indonesia: 5 };

/**
 * A place, such as a kid's home or the church office. Siblings share one, so it
 * is corrected in one place. Not everyone shares their full address, so knowing
 * only the area or region is enough.
 */
const Address = defineModel_('Address', {
  columns: {
    name: { type: 'string', required: true },
    place_type: { type: 'string', required: true, default: 'home', choices: ['home', 'church', 'church_office', 'other'] },
    country: { type: 'string', required: true, choices: ['singapore', 'indonesia', 'other'] },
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
    if (!['area', 'region', 'street', 'postal_code'].some((column) => address[column])) return { area: t_('problems.areaNeeded') };
    if (address.region && address.country !== 'singapore') return { region: t_('problems.singaporeOnly') };
    const digits = POSTAL_CODE_DIGITS_[address.country];
    if (digits && address.postal_code && !new RegExp(`^\\d{${digits}}$`).test(address.postal_code)) {
      return { postal_code: t_('problems.postalCode', { digits }) };
    }
    return {};
  },
});

/** Finds one of Singapore's areas however it was typed: 'toa payoh' -> { area: 'Toa Payoh', region: 'central', middle: [1.3367, 103.861] }. */
function knownArea_(text) {
  const simple = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '');
  for (const [region, areas] of Object.entries(SINGAPORE_AREAS)) {
    const area = Object.keys(areas).find((name) => simple(name) === simple(text));
    if (area) return { area, region, middle: areas[area] };
  }
  return null;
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
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}
