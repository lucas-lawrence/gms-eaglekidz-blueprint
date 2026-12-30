/**
 * Works out what each column of a pasted list is, so people can paste their own
 * sheet or form as it is. Anything it gets wrong can be changed on the page.
 */

const IMPORT_COURSES_ = ['courses', 'trainings', 'trainingscompleted'];

/** What can be imported for each type, and other headings people use for it, as nameKey_ writes them. The app's own labels work too. */
const IMPORT_FIELDS_ = {
  minister: {
    name: ['fullname'], class: ['group'], position: [], nij: [], gender: ['sex'], born_on: ['birthdate', 'birthday', 'dob'],
    whatsapp: ['whatsapp', 'mobile', 'mobilenumber', 'phone', 'phonenumber'], email: ['emailaddress'],
    serving_since: ['since', 'servingsince', 'ineksince'], status: [], status_on: [], left_reason: ['reason'], notes: [],
    courses: IMPORT_COURSES_, ministries: ['ministry', 'ministries'],
  },
  kid: {
    name: ['fullname'], gender: ['sex'], born_on: ['birthdate', 'birthday', 'dob'],
    grade: ['gradein', 'gradeinschool', 'schoolgrade', 'level', 'schoollevel', 'kelassekolah'], grade_other: [],
    school: ['nameofschool', 'schoolname', 'namasekolah'], class: [], position: [], nij: [],
    whatsapp: ['whatsapp', 'mobile', 'mobilenumber', 'phone', 'phonenumber'], email: ['emailaddress'],
    area: ['areaofresidence', 'residence', 'residentialarea', 'homearea'],
    parent_name: [], parent_phone: [], mother_name: [], mother_phone: [], father_name: [], father_phone: [], relationship: [],
    status: [], status_on: [], left_reason: ['reason'], notes: [], courses: IMPORT_COURSES_, ministries: ['ministry', 'ministries'], timestamp: ['capwaktu'],
  },
};

/** How people write "mother", "father" and "parent" in headings and cells. */
const PARENT_WORDS_ = {
  mother: /(^|[^\p{L}])(mother|mum|mom|mummy|mommy|mama|ibu)(?!\p{L})/iu,
  father: /(^|[^\p{L}])(father|dad|daddy|papa|ayah|bapak)(?!\p{L})/iu,
  parent: /(^|[^\p{L}])(parents?|guardians?|orang tua|wali)(?!\p{L})/iu,
};

/**
 * Finds the row with the headings, which may have a title or notes above it, and
 * what each of its columns is: { index, columns }. The visitor's own choices, in
 * fields named `column:<number>`, come first.
 */
function findHeadings_(rows, type, ministries, params) {
  const found = rows.slice(0, 10).map((cells, index) => {
    const columns = cells.map((heading) => importColumn_(heading, type, ministries));
    const keys = new Set(columns.filter(Boolean).map(({ key }) => key));
    return { index, columns, score: keys.size + (keys.has('name') ? 100 : 0) };
  });
  const { index, columns } = found.reduce((best, row) => (row.score > best.score ? row : best));
  const options = importOptions_(type, ministries);
  const chosen = columns.map((column, number) => {
    const choice = params[`column:${number}`];
    return choice === undefined ? column : options.find(({ key }) => key === choice) || null;
  });
  // A heading that comes twice only counts once, or the second could replace the first.
  const isFirst = (column, number) => chosen.findIndex((other) => other && other.key === column.key) === number;
  return { index, columns: chosen.map((column, number) => (column && isFirst(column, number) ? column : null)) };
}

/** Everything a column can be: { key, label } for a detail, or with a `ministry` for a yes or no about one ministry. */
function importOptions_(type, ministries) {
  return [
    ...[...Object.keys(IMPORT_FIELDS_[type]), ...LDP_COLUMNS_].map((key) => ({ key, label: importLabel_(key) })),
    ...ministries.map((ministry) => ({ key: `ministry:${ministry.id}`, label: ministry.name, ministry })),
  ];
}

function importLabel_(key) {
  return hasText_(`imports.headings.${key}`) ? t_(`imports.headings.${key}`) : columnLabel_(key);
}

function importColumn_(heading, type, ministries) {
  const options = importOptions_(type, ministries);
  const text = String(heading).replace(/[‘’`]/g, "'").replace(/\(.*?\)/g, ' ').replace(/\b20\d\d\b/g, ' ');
  const plain = nameKey_(text);
  if (!plain) return null;
  const pick = (key) => options.find((option) => option.key === key) || null;
  // A list can be in another language than the page.
  const labels = (key) => APP.languages.flatMap((language) => [findText_(language, `imports.headings.${key}`), findText_(language, `columns.${key}`)]);
  const known = (words) => options.find(({ key }) => [key, ...labels(key), ...(IMPORT_FIELDS_[type][key] || [])].some((name) => name && nameKey_(name) === words));
  const ministry = findImportMinistry_(plain, ministries);
  if (type === 'minister') return known(plain) || (ministry ? pick(`ministry:${ministry.id}`) : null);

  if (/specify|sebutkan/i.test(text)) return pick('grade_other');
  if (/relation|hubungan/i.test(text)) return pick('relationship');
  const isMother = PARENT_WORDS_.mother.test(text);
  const isFather = PARENT_WORDS_.father.test(text);
  if (isMother || isFather || PARENT_WORDS_.parent.test(text)) {
    const who = isMother === isFather ? 'parent' : (isMother && 'mother') || 'father';
    if (/whatsapp|phone|mobile|number|contact|nomor|telepon|\b(hp|wa)\b/i.test(text)) return pick(`${who}_phone`);
    // Other columns about a parent, such as their email or job, are left out.
    return /name|nama/i.test(text) || nameKey_(text.replace(/[^\p{L}]+/gu, ' ').replace(/\b(main|mother|mum|mom|father|dad|parents?|guardians?|orang tua|wali|utama|ibu|ayah|s)\b/gi, '')) === '' ? pick(`${who}_name`) : null;
  }
  // "Child's Birthdate" is "Birthdate".
  const own = nameKey_(text.replace(/\b(child|children|kid|student|anak)('?s)?\b/gi, ' '));
  return known(plain) || known(own) || (ministry ? pick(`ministry:${ministry.id}`) : null);
}

/** Finds a ministry by its name, or by the part before any brackets: 'SIC'. */
function findImportMinistry_(name, ministries) {
  const key = nameKey_(name);
  return ministries.find((ministry) => [ministry.name, ministry.name.replace(/\(.*?\)/g, '')].some((known) => nameKey_(known) === key));
}

/** The day a kid's grade was right: when the form was sent, but not before the year in a heading such as "Grade (2026)". */
function gradeDays_(headings, columns, lines) {
  const column = columns.findIndex((other) => other && other.key === 'grade');
  const [year] = (column >= 0 && headings[column].match(/\b20\d\d\b/)) || [];
  const stamps = columns.findIndex((other) => other && other.key === 'timestamp');
  const days = stamps < 0 ? [] : readTimestamps_(lines.map((cells) => cells[stamps] || ''));
  return lines.map((cells, index) => {
    const day = [days[index], year && `${year}-01-01`].filter(Boolean).sort().pop() || today_();
    return day > today_() ? today_() : day;
  });
}

/** Google Forms writes '12/13/2025 22:29:04' with the month first or second, depending on the Sheet. The whole column shows which. */
function readTimestamps_(cells) {
  const parts = cells.map((cell) => cell.match(/^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})/));
  const isMonthFirst = parts.some((part) => part && Number(part[2]) > 12);
  const isDayFirst = parts.some((part) => part && part[1].length < 4 && Number(part[1]) > 12);
  return parts.map((part) => {
    if (!part) return '';
    const [, first, second, third] = part;
    const pad = (number) => number.padStart(2, '0');
    if (first.length === 4) return `${first}-${pad(second)}-${pad(third)}`;
    if (third.length !== 4 || isMonthFirst === isDayFirst) return '';
    return isMonthFirst ? `${third}-${pad(first)}-${pad(second)}` : `${third}-${pad(second)}-${pad(first)}`;
  });
}

/** Splits text copied from a spreadsheet into rows: [{ line, cells }], without the empty ones. A cell with a line break or a tab in it comes in quotes. */
function splitRows_(text) {
  const rows = [[]];
  const pattern = /(?:"((?:[^"]|"")*)"(?=\t|\r?\n|$)|([^\t\r\n]*))(\t|\r?\n|$)/gy;
  const source = String(text || '');
  while (pattern.lastIndex <= source.length) {
    const [, quoted, plain, end] = pattern.exec(source);
    rows[rows.length - 1].push(quoted === undefined ? plain : quoted.replace(/""/g, '"'));
    if (!end) break;
    if (end !== '\t') rows.push([]);
  }
  return rows.map((cells, index) => ({ line: index + 1, cells })).filter(({ cells }) => cells.some((cell) => cell.trim()));
}
