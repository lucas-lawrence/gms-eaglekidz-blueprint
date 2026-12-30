/** A school. Kids point to it, so the app can show who goes to the same one. */
const School = defineModel_('School', {
  columns: {
    name: { type: 'string', required: true, unique: true },
    // Empty means what is usual for the school. See usualYearStart_.
    year_starts: { type: 'string', choices: ['january', 'april', 'june', 'july', 'august', 'september'] },
    notes: { type: 'string' },
  },

  validate(school) {
    if (!nameKey_(school.name)) return { name: t_('problems.invalid') };
    const same = findSchool_(school.name);
    return same && same.id !== school.id ? { name: t_('problems.taken') } : {};
  },
});

/** The official school names in the church's country, if the app has a list. */
function officialSchools_() {
  const { schools } = COUNTRIES[APP.country];
  return schools ? schools() : [];
}

/** The official spelling of a school: 'st hildas primary school' -> "St. Hilda's Primary School". Other names stay as typed. */
function officialSchoolName_(name) {
  if (findSchool_(name)) return name; // Already in the app under this name, even if it is a short one.
  const key = nameKey_(fullSchoolName_(name));
  return officialSchools_().find((school) => nameKey_(school) === key) || name;
}

/** Writes out a short name: 'SJI Junior' -> "St. Joseph's Institution Junior". Other names stay as typed. */
function fullSchoolName_(name) {
  const { schoolShortNames = {} } = COUNTRIES[APP.country];
  const short = Object.keys(schoolShortNames).find((text) => new RegExp(`\\b${text}\\b`, 'i').test(name));
  return short ? name.replace(new RegExp(`\\b${short}\\b`, 'i'), () => schoolShortNames[short]) : name;
}

/** Names to suggest: the schools in the app, then the official ones that aren't in it yet. */
function schoolSuggestions_() {
  return [...School.all().map(({ name }) => name), ...unusedSchoolNames_()].sort((a, b) => a.localeCompare(b));
}

/** Official names that aren't in the app yet. */
function unusedSchoolNames_() {
  const keys = new Set(School.all().map(({ name }) => nameKey_(name)));
  return officialSchools_().filter((name) => !keys.has(nameKey_(name)));
}

function findSchool_(name) {
  const key = nameKey_(name);
  return (key && School.all().find((school) => nameKey_(school.name) === key)) || null;
}
