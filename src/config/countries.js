/**
 * What the app knows about each country. Set your church's own country in
 * src/config/app.js. To add one, see docs/guides/countries.md.
 *
 * Everything is optional:
 * - postalCodeDigits: how long a postal code is, to catch typing mistakes.
 * - areas: names to choose from, as { 'Toa Payoh': { region, middle: [latitude, longitude] } }.
 *   Without it, people type the area, and the app suggests the ones typed before.
 * - schools: names to suggest. Without it, only schools already in the app.
 *
 * The lists are functions because their files may load after this one.
 */
const COUNTRIES = {
  singapore: { postalCodeDigits: 6, areas: () => SINGAPORE_AREAS_, schools: () => [...SINGAPORE_SCHOOLS_, ...SINGAPORE_INTERNATIONAL_SCHOOLS_] },
  indonesia: { postalCodeDigits: 5 },
  other: {},
};
