/**
 * What the app knows about each country. Set your church's own country in
 * src/config/church.js. To add one, see docs/guides/countries.md.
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

/** What is missing from the church's own settings, or '' if the app can start. */
function churchProblem_() {
  const file = 'src/config/church.js';
  if (!APP.country && !APP.timeZone) return `This church has no settings yet. Copy church.example.js to ${file}, fill it in and push again.`;
  if (!hasOwn_(COUNTRIES, APP.country)) return `Set country in ${file} to one of these: ${Object.keys(COUNTRIES).join(', ')}.`;
  if (!APP.timeZone) return `Set timeZone in ${file} to a name such as 'Asia/Jakarta'.`;
  return '';
}
