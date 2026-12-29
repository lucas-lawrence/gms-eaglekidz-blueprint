/**
 * Adds many ministers in one go, from rows copied out of a spreadsheet. The first
 * time the form is sent, it only checks the rows and shows what would happen.
 * Nothing is saved until every row is right and the visitor confirms.
 */
const ImportsController = {
  index() {
    return render_('imports/index', { title: t_('imports.title'), ministries: Ministry.all().filter(({ active }) => active).map(({ name }) => name) });
  },

  run(request) {
    const { rows, step } = request.params;
    if (step !== 'save') return importPreview_(importPlan_(rows));

    return withLock_(() => {
      // Everything is checked again, because the page or the Sheet may have changed since.
      const plan = importPlan_(rows);
      const adding = plan.people.filter(({ isExisting }) => !isExisting);
      if (plan.people.some(({ problems }) => problems.length)) throw namedError_('Refused', t_('imports.changed'));
      if (!adding.length) throw namedError_('Refused', t_('imports.nobodyNew'));

      const people = Person.createAll(adding.map(({ attributes }) => attributes));
      MinistryMembership.createAll(people.flatMap(({ id }, index) => adding[index].ministries.map((ministry) => ({ person_id: id, ministry_id: ministry.id }))));
      refreshAccess_();
      return { message: t_('imports.added', { count: people.length }), links: [{ label: t_('people.back'), url: urlFor_('people', { view: 'minister' }) }] };
    });
  },
};

/** Headings that people use, as nameKey_ writes them. The app's own labels work too. */
const IMPORT_HEADINGS_ = {
  name: ['fullname'],
  class: ['group'],
  position: [],
  nij: [],
  gender: [],
  born_on: ['birthdate', 'birthday'],
  whatsapp: ['whatsapp', 'mobile', 'mobilenumber', 'phone', 'phonenumber'],
  email: ['emailaddress'],
  serving_since: ['since', 'servingsince', 'ineksince'],
  status: [],
  status_on: [],
  notes: [],
  courses: ['courses', 'trainings', 'trainingscompleted'],
  ministries: ['ministry', 'ministries'],
};

/** Short names for positions, as people write them in their own sheets. */
const IMPORT_POSITIONS_ = { cgl: 'cg_leader', tl: 'team_leader' };

/** What spreadsheets show for nothing. */
const IMPORT_BLANKS_ = ['', '-', '#N/A', 'N/A', '#REF!', '#VALUE!'];

/**
 * Reads the pasted rows. Returns { people, unused }: each person has their
 * { line, name, attributes, ministries, problems, isExisting, lookalike }, and `unused` are the
 * headings the app doesn't know.
 */
function importPlan_(text) {
  const [headings = [], ...lines] = splitCells_(text);
  const ministries = Ministry.all().filter(({ active }) => active);
  const columns = headings.map((heading) => importColumn_(heading, ministries));
  // A heading that comes twice only counts once, or the second could replace the first.
  const used = columns.map((column, index) => (column && columns.findIndex((other) => other && other.key === column.key) === index ? column : null));
  if (!used.some((column) => column && column.key === 'name')) throw validationError_('Import', { rows: t_('imports.noHeadings') });
  if (!lines.length) throw validationError_('Import', { rows: t_('imports.noRows') });
  // Without its heading, a column's values could end up under the wrong one.
  if (lines.some((cells) => cells.slice(headings.length).some((cell) => cell.trim()))) throw validationError_('Import', { rows: t_('imports.moreColumns') });
  if (lines.length > 500) throw validationError_('Import', { rows: t_('imports.tooMany') });

  const everyone = Person.all();
  const people = lines.map((cells, index) => {
    const person = readImportRow_(used, cells, ministries);
    const isKnown = everyone.some((other) => isSamePerson_(other, person.attributes));
    const lookalike = isKnown ? '' : findLookalike_(person.attributes, everyone);
    return { line: index + 2, ...person, isExisting: isKnown || Boolean(lookalike), lookalike };
  });
  people.forEach((person, index) => {
    if (person.isExisting) {
      person.problems = [];
      return;
    }
    const isRepeat = (other) => isSamePerson_(other.attributes, person.attributes) || (person.attributes.nij && other.attributes.nij === person.attributes.nij);
    const twin = people.slice(0, index).find(isRepeat);
    if (twin) person.problems.push(t_('imports.repeated', { line: twin.line }));
  });
  return { people, unused: headings.filter((heading, index) => heading.trim() && !used[index]) };
}

/** What a heading stands for: { key, column } for a detail, or { key, ministry } for a yes or no about one ministry. */
function importColumn_(heading, ministries) {
  const key = nameKey_(heading.replace(/\(.*?\)/g, ''));
  if (!key) return null;
  const column = [...Object.keys(IMPORT_HEADINGS_), ...LDP_COLUMNS_]
    .find((name) => [name, columnLabel_(name), ...(IMPORT_HEADINGS_[name] || [])].some((known) => nameKey_(known) === key));
  if (column) return { key: column, column };
  const ministry = findImportMinistry_(key, ministries);
  return ministry ? { key: `ministry:${ministry.id}`, ministry } : null;
}

/** Finds a ministry by its name, or by the part before any brackets: 'SIC'. */
function findImportMinistry_(name, ministries) {
  const key = nameKey_(name);
  return ministries.find((ministry) => [ministry.name, ministry.name.replace(/\(.*?\)/g, '')].some((known) => nameKey_(known) === key));
}

function readImportRow_(columns, cells, ministries) {
  const attributes = { type: 'minister' };
  const problems = {};
  const joined = new Map();
  columns.forEach((column, index) => {
    const cell = tidyName_(cells[index]);
    if (!column || IMPORT_BLANKS_.includes(cell.toUpperCase())) return;
    const label = column.ministry ? column.ministry.name : hasText_(`imports.headings.${column.key}`) ? t_(`imports.headings.${column.key}`) : columnLabel_(column.key);
    try {
      if (column.ministry) {
        if (readYesNo_(cell)) joined.set(column.ministry.id, column.ministry);
      } else if (column.key === 'ministries') {
        cell.split(',').map(tidyName_).filter(Boolean).forEach((name) => {
          const ministry = findImportMinistry_(name, ministries);
          if (!ministry) throw new Error(t_('imports.unknown', { value: name }));
          joined.set(ministry.id, ministry);
        });
      } else if (column.key === 'courses') {
        cell.split(',').map(tidyName_).filter(Boolean).forEach((name) => {
          const course = LDP_COLUMNS_.find((known) => nameKey_(known) === nameKey_(name));
          if (!course) throw new Error(t_('imports.unknown', { value: name }));
          attributes[course] = true;
        });
      } else {
        const value = readImportCell_(column.key, cell);
        // "MSJ 1, MSJ 2" in one column and FALSE in another shouldn't cancel each other.
        if (!(LDP_COLUMNS_.includes(column.key) && attributes[column.key])) attributes[column.key] = value;
      }
    } catch (error) {
      problems[column.key] = `${label} ${error.message}`;
    }
  });

  try {
    Person.check(attributes);
  } catch (error) {
    if (error.name !== 'ValidationError') throw error;
    // A value that couldn't be read isn't also "required".
    Object.entries(error.errors).filter(([column]) => !problems[column])
      .forEach(([column, problem]) => { problems[column] = `${columnLabel_(column)} ${problem}`; });
  }
  return { name: attributes.name || '', attributes, ministries: Array.from(joined.values()), problems: Object.values(problems) };
}

function readImportCell_(column, cell) {
  const { type, choices } = Person.columns[column];
  if (type === 'boolean') return readYesNo_(cell);
  if (type === 'date') return readImportDate_(cell);
  if (type === 'phone') return savedPhone_(importPhone_(cell));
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

/** Adds the + that spreadsheets drop: '(65)91234567' -> '+6591234567'. A number too short to have a country code stays as it is. */
function importPhone_(cell) {
  const digits = cell.replace(/\D/g, '');
  return !cell.startsWith('+') && /^[1-9]\d{9,}$/.test(digits) ? `+${digits}` : cell;
}

/** The same name, and the same birthday unless one of them has none. */
function isSamePerson_(a, b) {
  if (!a.name || !b.name || nameKey_(a.name) !== nameKey_(b.name)) return false;
  return !a.born_on || !b.born_on || a.born_on === b.born_on;
}

/**
 * Someone in the app who may be the same person under another name, as text to show,
 * or ''. They are skipped, because adding a missing person later is easier than
 * finding and merging two records of one person.
 */
function findLookalike_(person, everyone) {
  const same = (column, other) => Boolean(person[column]) && nameKey_(String(person[column])) === nameKey_(String(other[column] || ''));
  const hasOtherBirthday = (other) => Boolean(person.born_on && other.born_on && person.born_on !== other.born_on);
  const reasons = [
    ['imports.sameNij', (other) => same('nij', other)],
    ['imports.sameName', (other) => same('name', other)],
    // A kid is often saved with a parent's number or email.
    ['imports.sameEmail', (other) => other.type !== 'kid' && same('email', other)],
    ['imports.samePhone', (other) => other.type !== 'kid' && same('whatsapp', other)],
    ['imports.similarName', (other) => !hasOtherBirthday(other) && isPartOfName_(person.name, other.name)],
  ];
  for (const [text, matches] of reasons) {
    const other = everyone.find(matches);
    if (other) return t_(text, { name: other.name });
  }
  return '';
}

/** Whether every word of the shorter name is in the longer one, in any order: 'Kim Lee' and 'Lee Kim Ann'. */
function isPartOfName_(a, b) {
  const [shorter, longer] = [a, b].map((name) => String(name || '').split(/\s+/).map(nameKey_).filter(Boolean)).sort((x, y) => x.length - y.length);
  return shorter.length > 0 && shorter.every((word) => longer.includes(word));
}

/** Splits text copied from a spreadsheet into rows of cells. A cell with a line break or a tab in it comes in quotes. */
function splitCells_(text) {
  const rows = [[]];
  const pattern = /(?:"((?:[^"]|"")*)"(?=\t|\r?\n|$)|([^\t\r\n]*))(\t|\r?\n|$)/gy;
  const source = String(text || '');
  while (pattern.lastIndex <= source.length) {
    const [, quoted, plain, end] = pattern.exec(source);
    rows[rows.length - 1].push(quoted === undefined ? plain : quoted.replace(/""/g, '"'));
    if (!end) break;
    if (end !== '\t') rows.push([]);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

/** What the page shows before anything is saved. */
function importPreview_({ people, unused }) {
  const adding = people.filter(({ isExisting, problems }) => !isExisting && !problems.length);
  const wrong = people.filter(({ problems }) => problems.length);
  const existing = people.filter(({ isExisting, lookalike }) => isExisting && !lookalike);
  const maybe = people.filter(({ lookalike }) => lookalike);
  return {
    message: [
      t_('imports.willAdd', { count: adding.length }),
      existing.length ? t_('imports.willSkip', { count: existing.length }) : '',
      maybe.length ? t_('imports.maybeSkip', { count: maybe.length }) : '',
      wrong.length ? t_('imports.wrong', { count: wrong.length }) : '',
    ].filter(Boolean).join(' '),
    unused: unused.length ? t_('imports.unused', { headings: unused.join(', ') }) : '',
    canSave: adding.length > 0 && !wrong.length,
    button: t_('imports.confirm', { count: adding.length }),
    // Problems first, so nobody has to look for them.
    people: [...wrong, ...maybe, ...existing, ...adding].map(({ line, name, attributes, ministries, problems, isExisting, lookalike }) => ({
      line,
      name,
      problems,
      isExisting,
      lookalike,
      details: [
        ...['class', 'position'].map((column) => choiceLabel_(column, attributes[column])),
        attributes.born_on && !problems.length ? display_('date', attributes.born_on) : '',
        ...passedCourses_(attributes, LDP_COLUMNS_),
        ...ministries.map((ministry) => ministry.name),
        attributes.status && attributes.status !== 'active' ? choiceLabel_('status', attributes.status) : '',
      ].filter(Boolean).join(' · '),
    })),
  };
}
