/** Reads what people type in their own sheets and forms, such as 'Primary 5', '9123 4567' or 'Yishub'. */

/** Short names for positions, as people write them in their own sheets. */
const IMPORT_POSITIONS_ = { cgl: 'cg_leader', tl: 'team_leader' };

/** Whether a cell says that there is nothing. */
function isBlankCell_(cell) {
  return ['', '-', '#N/A', 'N/A', 'NA', 'NIL', 'NONE', '#REF!', '#VALUE!'].includes(cell.toUpperCase());
}

/** Reads a cell for one of the Person columns. The error's message follows the column's label. */
function readImportCell_(column, cell) {
  const { type, choices } = Person.columns[column];
  if (type === 'boolean') return readYesNo_(cell);
  if (type === 'date') return readImportDate_(cell);
  if (type === 'phone') return readImportPhone_(cell);
  if (!choices) return cell;
  // 'All Star' and 'Allstars' are the same, in any language of the app.
  const key = (text) => nameKey_(text).replace(/s$/, '');
  const known = choices.find((value) => [value, ...APP.languages.map((language) => findText_(language, `choices.${column}.${value}`))]
    .some((name) => key(name) === key(cell))) || (column === 'position' && IMPORT_POSITIONS_[nameKey_(cell)]);
  if (!known) throw new Error(t_('imports.unknown', { value: cell }));
  return known;
}

function readYesNo_(cell) {
  const key = cell.toLowerCase();
  if (['true', 'yes', 'y', 'ya', '1', 'x', '✓', '✔'].includes(key)) return true;
  if (['false', 'no', 'n', 'tidak', '0'].includes(key)) return false;
  throw new Error(t_('imports.unknown', { value: cell }));
}

/** Reads '21 Dec 2002', '21/12/2002' with the day first, or '2002-12-21'. */
function readImportDate_(cell) {
  const [, year, month, day] = cell.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/) || [];
  const [, first, middle, last] = year ? [null, day, month, year] : cell.match(/^(\d{1,2})[\s/.-]+(\p{L}+|\d{1,2})[\s/.,-]+(\d{4})$/u) || [];
  const months = APP.languages.map((language) => findText_(language, 'dates.monthsShort'));
  const number = /^\d+$/.test(middle || '') ? Number(middle)
    : Math.max(...months.map((names) => names.findIndex((name) => (middle || '?').toLowerCase().startsWith(name.toLowerCase())))) + 1;
  if (!number) throw new Error(t_('imports.date'));
  return [last, String(number).padStart(2, '0'), first.padStart(2, '0')].join('-');
}

/** Adds the country code that people leave out: '9123 4567' and '(65)91234567' -> '+6591234567'. Words in it, such as '(mum)', don't matter. */
function readImportPhone_(cell) {
  const text = cell.replace(/[^\d+]/g, '');
  const { phoneCodes = [] } = COUNTRIES[APP.country];
  const tries = text.startsWith('+') ? [text] : [
    ...phoneCodes.map((code) => `+${code}${text}`),
    ...(/^[1-9]\d{9,}$/.test(text) ? [`+${text}`] : []),
  ];
  for (const number of tries) {
    try {
      return savedPhone_(number);
    } catch (error) { /* The next one may fit. */ }
  }
  return savedPhone_(cell);
}

/** 'Primary 5', 'P5', 'Sec 1', 'K2', 'SMP 2' or 'Grade 7 in another school' as one of the app's grades, or ''. */
function readGrade_(cell) {
  const text = cell.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
  const number = (pattern) => Number((text.match(pattern) || [])[1] || 0);
  const kindergarten = text.match(/^(?:k|kindergarten|tk) ?([123ab])\b/);
  if (kindergarten) return `kindergarten_${{ a: 1, b: 2 }[kindergarten[1]] || kindergarten[1]}`;
  if (/^(kindergarten|tk)\b/.test(text)) return 'kindergarten';
  const nursery = text.match(/^(?:n|nursery) ?([12])\b/);
  if (nursery) return `nursery_${nursery[1]}`;
  if (/^(pre ?school|pre ?nursery|nursery|playgroup|pg|paud|kb)/.test(text)) return 'preschool';
  const junior = number(/^smp ?(\d)\b/);
  const senior = number(/^sma ?(\d{1,2})\b/);
  const grade = number(/^(?:primary|pri|p|sd) ?([1-6])\b/)
    || (number(/^(?:secondary|sec|s) ?([1-6])\b/) && number(/^(?:secondary|sec|s) ?([1-6])\b/) + 6)
    || (junior && (junior > 3 ? junior : junior + 6))
    || (senior && (senior > 3 ? senior : senior + 9))
    || number(/^(?:grade|gr|g|kelas) ?(\d{1,2})\b/)
    || number(/^(\d{1,2})$/)
    // Year 1 in British schools is a year before Grade 1.
    || (number(/^(?:year|yr|y) ?(\d{1,2})\b/) - 1);
  if (/^(?:year|yr|y) ?1\b/.test(text)) return 'kindergarten_2';
  return grade >= 1 && grade <= 12 ? String(grade) : '';
}

/**
 * The name to use for a school: one that is in the app or on the official list if
 * it is clearly the same, even with a word left out or one letter wrong. The grade
 * tells "St. Hilda" in Secondary 1 from the primary school. Otherwise as it was
 * typed, or '' if it says they have none.
 */
function readSchoolName_(cell, grade) {
  if (/^(home ?school(ed|ing)?|awaiting.*|waiting.*|not yet.*|tbc|tba)$/i.test(cell)) return '';
  const lists = once_('school names', () => [School.all().map(({ name }) => name), officialSchools_()]
    .map((names) => new Map(names.map((name) => [nameKey_(name), name]))));
  const level = Number(grade) >= 7 ? 'secondary' : Number(grade) >= 1 ? 'primary' : '';
  // "Example School, moving soon" is Example School.
  const first = cell.split(',')[0].trim();
  for (const text of new Set([cell, first, fullSchoolName_(first)])) {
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
  return tidyName_(cell.split(',')[0]);
}

/** Where someone lives: { country, area }. An area the app doesn't know stays as it was typed. */
function readArea_(cell) {
  const { abroad } = COUNTRIES[APP.country];
  const text = tidyName_(cell);
  if (abroad && abroad.test(text)) return { country: 'other', area: text.replace(/(^|\s)\p{Ll}/gu, (letter) => letter.toUpperCase()) };
  const names = Object.keys(knownAreas_(APP.country));
  for (const part of [text, ...text.split(/[/,&]/)]) {
    const key = nameKey_(part);
    const known = names.find((name) => nameKey_(name) === key) || names.find((name) => key.length > 4 && isOneLetterOff_(key, nameKey_(name)));
    if (known) return { country: APP.country, area: known };
  }
  return { country: APP.country, area: text };
}

/** Whether two words differ by one letter that is wrong, missing or extra. */
function isOneLetterOff_(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  return Math.max(a.length, b.length) - start - end <= 1;
}
