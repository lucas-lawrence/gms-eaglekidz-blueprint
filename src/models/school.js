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

/** The official spelling of a school: 'st hildas primary school' -> "St. Hilda's Primary School". Other names only get their capitals. */
function officialSchoolName_(name) {
  if (findSchool_(name)) return name; // Already in the app under this name, even if it is a short one.
  const key = nameKey_(fullSchoolName_(name));
  return officialSchools_().find((school) => nameKey_(school) === key) || properSchoolName_(name);
}

/** Letters that stand for words, in any country's schools. The short names in countries.js are known too. */
const SCHOOL_INITIALS_ = ['SJK', 'SJKC', 'SJKT', 'SK', 'SMK', 'SMJK', 'SD', 'SMP', 'SMA', 'TK', 'CHIJ', 'ACS', 'SOTA', 'PAP', 'MOE', 'UWC', 'ISS', 'AIS', 'EIS', 'YMCA'];
const SMALL_SCHOOL_WORDS_ = ['of', 'and', 'the', 'for', 'at', 'in', 'on', 'by', 'de', 'la', 'dan'];

/** A school's name with capital first letters: 'SJK ( C ) GREEN HILL' -> 'SJK (C) Green Hill'. */
function properSchoolName_(name) {
  const initials = [...SCHOOL_INITIALS_, ...Object.keys(COUNTRIES[APP.country].schoolShortNames || {}).map((short) => short.toUpperCase())];
  const words = tidyName_(name).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').split(' ');
  const isShouted = (part) => part.length > 2 && part === part.toUpperCase() && /[AEIOUY]/.test(part) && !initials.includes(part);
  // One word in capitals may be initials the app doesn't know. Two or more are just typed that way.
  const count = words.filter((word) => isShouted(word.replace(/[^\p{L}]/gu, ''))).length;
  return words.map((word, index) => {
    if (index && SMALL_SCHOOL_WORDS_.includes(word)) return word;
    return word.replace(/(?<![\p{L}\p{N}])\p{L}[\p{L}\p{M}'’]*/gu, (part) => {
      if (initials.includes(part.toUpperCase())) return part.toUpperCase();
      return part === part.toLowerCase() || (count > 1 && isShouted(part)) ? capitalised_(part) : part;
    });
  }).join(' ');
}

/** Writes out a short name: 'SJI Junior' -> "St. Joseph's Institution Junior". Other names stay as typed. */
function fullSchoolName_(name) {
  const { schoolShortNames = {} } = COUNTRIES[APP.country];
  const short = Object.keys(schoolShortNames).find((text) => new RegExp(`\\b${text}\\b`, 'i').test(name));
  return short ? name.replace(new RegExp(`\\b${short}\\b`, 'i'), () => schoolShortNames[short]) : name;
}

/**
 * The school in `lists` that is clearly the same as what was typed, even with a
 * word left out or one letter wrong, or ''. The grade tells "St. Hilda" in
 * Secondary 1 from the primary school. Each list comes from schoolsByKey_, and
 * the first one is preferred.
 */
function matchSchool_(typed, grade, lists) {
  const level = Number(grade) >= 7 ? 'secondary' : Number(grade) >= 1 ? 'primary' : '';
  // "Example School, moving soon" is Example School.
  const first = typed.split(',')[0].trim();
  for (const text of new Set([typed, first, fullSchoolName_(first)])) {
    const key = nameKey_(text.replace(/\bsec\b/gi, 'secondary').replace(/\bpri\b/gi, 'primary'));
    // People leave out the 's of a name such as St. Hilda's.
    const tries = [key, `${key}s`].flatMap((name) => [name, `${name}school`, ...(level ? [`${name}${level}school`] : [])]);
    for (const names of lists) {
      const exact = [...tries, key.replace(/school$/, '')].find((name) => names.has(name)); // Some are typed with an extra "school".
      if (exact) return names.get(exact);
    }
    const near = key.length < 8 ? [] : lists.flatMap((names) => Array.from(names).filter(([known]) => tries.some((name) => isOneLetterOff_(name, known))).map(([, name]) => name));
    if (new Set(near.map(nameKey_)).size === 1) return near[0];
  }
  return '';
}

function schoolsByKey_(names) {
  return new Map(names.map((name) => [nameKey_(name), name]));
}

/**
 * Saved schools that are clearly an official one under another name, or that
 * need other capital letters: [{ school, name, into, kids }]. `into` is the school that already has the
 * official name, so the two become one. Nothing is changed here.
 */
function schoolFixes_() {
  const lists = [schoolsByKey_(officialSchools_())];
  const schools = School.all();
  const official = new Set(officialSchools_());
  const kids = {};
  Person.all().filter(({ school_id }) => school_id).forEach((kid) => { (kids[kid.school_id] = kids[kid.school_id] || []).push(kid); });
  return schools.filter(({ name }) => name && !official.has(name)).map((school) => {
    const own = kids[school.id] || [];
    const active = own.filter(({ status }) => status === 'active');
    const grades = (active.length ? active : own).map((kid) => currentGrade_(kid));
    // Kids in different schools under one name need a person to sort them out.
    const names = new Set((grades.length ? grades : ['']).map((grade) => matchSchool_(school.name, grade, lists)));
    const [known] = names;
    const name = (names.size === 1 && known) || properSchoolName_(school.name);
    return name !== school.name ? { school, name, into: schools.find((other) => other.id !== school.id && nameKey_(other.name) === nameKey_(name)) || null, kids: own.length } : null;
  }).filter(Boolean).sort((a, b) => byName_(a.school, b.school));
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
