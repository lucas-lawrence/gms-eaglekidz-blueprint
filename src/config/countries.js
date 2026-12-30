/**
 * What the app knows about each country. Set your church's own country in
 * src/config/church.js. To add one, see docs/guides/countries.md.
 *
 * Everything is optional:
 * - postalCodeDigits: how long a postal code is, to catch typing mistakes.
 * - areas: names to choose from, as { 'Toa Payoh': { region, middle: [latitude, longitude] } }.
 *   Without it, people type the area, and the app suggests the ones typed before.
 * - schools: names to suggest. Without it, only schools already in the app.
 * - schoolShortNames: what people call a school, and its full name. The first that fits is used.
 * - yearStarts: the month the school year starts in, so that grades can move up. January without it.
 * - international: the same for international schools, with the ones that follow the country's own year as `exceptions`.
 * - phoneCodes: country codes to try for numbers typed without one, the church's own first.
 * - abroad: places over the border that people type as their area.
 *
 * The lists are functions because their files may load after this one.
 */
const COUNTRIES = {
  singapore: {
    postalCodeDigits: 6,
    areas: () => SINGAPORE_AREAS_,
    schools: () => [...SINGAPORE_SCHOOLS_, ...SINGAPORE_INTERNATIONAL_SCHOOLS_],
    schoolShortNames: {
      'SJI International School': "St. Joseph's Institution International",
      SJI: "St. Joseph's Institution",
      GESS: 'German European School Singapore',
      HIHS: "Holy Innocents' High School",
    },
    yearStarts: 'january',
    // SJI International and the Australian International School run from January to December.
    international: { yearStarts: 'august', schools: () => SINGAPORE_INTERNATIONAL_SCHOOLS_, exceptions: /^(sji|(st|saint)josephs?institution)international|^australianinternational/ },
    phoneCodes: ['65', '60'],
    abroad: /\b(johor|jb|malaysia|batam)\b/i,
  },
  indonesia: { postalCodeDigits: 5, yearStarts: 'july', phoneCodes: ['62'] },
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
