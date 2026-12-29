/** Every model, by name. */
const MODELS_ = {};

const COLUMN_TYPES_ = ['string', 'phone', 'number', 'boolean', 'date', 'datetime'];
const AUTOMATIC_COLUMNS_ = ['id', 'created_at', 'updated_at'];

/**
 * Defines a model stored in its own tab.
 *
 *   const Product = defineModel_('Product', {
 *     columns: { name: { type: 'string', required: true, unique: true } },
 *     belongsTo: ['Category'],   // adds a required category_id column
 *   });
 *
 * Column options: type (string, phone, number, boolean, date, datetime), required, unique,
 * default, pattern (a regular expression that text must match), and
 * - choices: the only values allowed, such as ['small', 'large']. Their names come
 *   from `choices.<column>` in src/config/locales.
 * - references: a model this column points to, for a link that is optional or has
 *   its own name: manager_id: { type: 'string', references: 'Person' }. End the
 *   column's name with _id.
 * A phone is saved with its country code, such as '+6281234567890'.
 * A date is text such as '2026-12-29', so time zones can't shift it by a day.
 *
 * For any other rule, add validate(record, previous). It returns problems by
 * column, such as { name: 'is too long' }, or {}. `previous` is null for a new record.
 *
 * Set label(record) to choose what a record is called in lists and links.
 *
 * The tab name is the plural of the model name. Set `table` to choose another.
 * Records are plain objects, such as { id, name, category_id, created_at, updated_at }.
 */
function defineModel_(name, { columns = {}, belongsTo = [], table = tableName_(name), validate = null, label = null } = {}) {
  Object.entries(columns).forEach(([column, options]) => {
    if (AUTOMATIC_COLUMNS_.includes(column)) throw new Error(`${name}: "${column}" is added automatically.`);
    if (!COLUMN_TYPES_.includes(options.type)) throw new Error(`${name}.${column}: unknown type "${options.type}".`);
  });

  const references = {};
  belongsTo.forEach((parent) => {
    references[`${snakeCase_(parent)}_id`] = { type: 'string', required: true, references: parent };
  });

  const model = {
    name,
    table,
    validate,
    label,
    columns: {
      id: { type: 'string' },
      ...columns,
      ...references,
      created_at: { type: 'datetime' },
      updated_at: { type: 'datetime' },
    },

    all() {
      return readTable_(model).rows.map((row) => row.record);
    },

    /** Returns one record, or null. */
    find(id) {
      return model.all().find((record) => record.id === id) || null;
    },

    /** Returns records matching every value: User.where({ active: true }) */
    where(conditions) {
      const wanted = Object.entries(conditions).map(([column, value]) => {
        if (!hasOwn_(model.columns, column)) throw new Error(`${name} has no column "${column}".`);
        return [column, castValue_(model.columns[column].type, value)];
      });
      return model.all().filter((record) => wanted.every(([column, value]) => sameValue_(record[column], value)));
    },

    /** Whether this visitor may change the tab, as far as its protection goes. */
    canWrite() {
      const sheet = findTab_(model.table);
      return Boolean(sheet) && canWrite_(sheet);
    },

    /**
     * Checks values without saving them, for a new record or for a change to
     * `previous`. Use it before saving several records that belong together.
     */
    check(attributes, previous = null) {
      validate_(model, previous || defaults_(model), attributes, readTable_(model).rows, previous);
    },

    create(attributes) {
      return model.createAll([attributes])[0];
    },

    /**
     * Saves several new records in one go, which is much faster than one by one.
     * All are checked first, so either all of them are saved or none. A custom
     * validate() sees the tab as it was before, not the other new records.
     */
    createAll(list) {
      return withLock_(() => {
        const { sheet, headers, rows } = readTableToWrite_(model);
        const now = new Date();
        const records = list.map((attributes) => {
          const record = validate_(model, defaults_(model), attributes, rows, null);
          Object.assign(record, { id: Utilities.getUuid(), created_at: now, updated_at: now });
          rows.push({ record });
          return record;
        });
        if (!records.length) return records;

        const firstRow = sheet.getLastRow() + 1;
        const missing = firstRow + records.length - 1 - sheet.getMaxRows();
        if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
        const cells = records.map((record) => headers.map((header) => (
          hasOwn_(model.columns, header) ? toCell_(model.columns[header].type, record[header]) : ''
        )));
        forgetTables_(table);
        sheet.getRange(firstRow, 1, cells.length, headers.length).setValues(cells);
        return records;
      });
    },

    /** Changes only the given columns. Other cells in the row are left alone. */
    update(id, attributes) {
      return model.updateAll([[id, attributes]])[0];
    },

    /** Changes several records in one go: Task.updateAll([[id, { done: true }], ...]). Works like createAll. */
    updateAll(changes) {
      return withLock_(() => {
        const { sheet, headers, rows } = readTableToWrite_(model);
        const now = new Date();
        const saves = changes.map(([id, attributes]) => {
          const row = findRow_(model, rows, id);
          const record = validate_(model, row.record, attributes, rows, row.record);
          record.updated_at = now;
          row.record = record;
          return { row, record, columns: [...Object.keys(attributes), 'updated_at'] };
        });
        if (saves.length) forgetTables_(table);

        saves.forEach(({ row, record, columns }) => columns.forEach((column) => {
          sheet.getRange(row.rowNumber, headers.indexOf(column) + 1)
            .setValue(toCell_(model.columns[column].type, record[column]));
        }));
        return saves.map(({ record }) => record);
      });
    },

    /** Removes the row. Refuses if another record still points to it. */
    delete(id) {
      model.deleteAll([id]);
    },

    /** Removes several rows in one go. They may point to each other. */
    deleteAll(ids) {
      if (!ids.length) return;
      withLock_(() => {
        const { sheet, rows } = readTableToWrite_(model);
        const removing = new Set(ids);
        const numbers = Array.from(removing, (id) => findRow_(model, rows, id).rowNumber).sort((a, b) => b - a);

        Object.values(MODELS_).forEach((child) => {
          Object.entries(child.columns).forEach(([column, options]) => {
            if (options.references !== name || !findTab_(child.table)) return;
            if (child.all().some((other) => removing.has(other[column]) && !(child === model && removing.has(other.id)))) {
              const error = namedError_('RecordInUse', `This ${name} is still used in "${child.table}".`);
              throw Object.assign(error, { table: child.table });
            }
          });
        });

        forgetTables_(table);
        // Sheets refuses to delete the last row below the header.
        if (sheet.getMaxRows() - numbers.length < 2) sheet.insertRowAfter(sheet.getMaxRows());
        // From the bottom up, so the other row numbers stay right. Rows next to each other go together.
        while (numbers.length) {
          const last = numbers.shift();
          let first = last;
          while (numbers[0] === first - 1) first = numbers.shift();
          sheet.deleteRows(first, last - first + 1);
        }
      });
    },
  };

  MODELS_[name] = model;
  return model;
}

function defaults_(model) {
  return Object.fromEntries(Object.entries(model.columns)
    .map(([column, options]) => [column, options.default === undefined ? null : options.default]));
}

function findRow_(model, rows, id) {
  const row = rows.find(({ record }) => record.id === id);
  if (!row) throw namedError_('RecordNotFound', `${model.name} not found.`);
  return row;
}

/**
 * Returns a copy of `current` with the new attributes applied. If anything is
 * invalid it throws a ValidationError whose `errors` maps columns to messages.
 */
function validate_(model, current, attributes, rows, previous) {
  const record = { ...current };
  const errors = {};

  Object.entries(attributes).forEach(([column, value]) => {
    if (!hasOwn_(model.columns, column) || AUTOMATIC_COLUMNS_.includes(column)) {
      throw new Error(`${model.name}: "${column}" cannot be set.`);
    }
    try {
      record[column] = castValue_(model.columns[column].type, value);
    } catch (error) {
      errors[column] = error.message;
    }
  });

  Object.entries(model.columns).forEach(([column, options]) => {
    if (errors[column]) return;
    const value = record[column];
    if (value === null || (typeof value === 'string' && !value.trim())) {
      if (options.required) errors[column] = t_('problems.required');
      return;
    }
    if (options.pattern && !options.pattern.test(String(value).trim())) {
      errors[column] = t_('problems.invalid');
      return;
    }
    if (options.choices && !options.choices.includes(value)) {
      errors[column] = t_('problems.notAllowed');
      return;
    }
    if (options.unique) {
      const normalise = (item) => String(item).trim().toLowerCase();
      const taken = rows.some((row) => (
        row.record.id !== record.id && row.record[column] !== null
          && normalise(row.record[column]) === normalise(value)
      ));
      if (taken) errors[column] = t_('problems.taken');
    }
    if (options.references) {
      const parent = MODELS_[options.references];
      if (!parent) throw new Error(`${model.name} belongs to ${options.references}, which is not defined.`);
      if (!parent.find(value)) errors[column] = t_('problems.noMatch');
    }
  });

  // Custom rules can rely on every column having passed the checks above.
  if (!Object.keys(errors).length && model.validate) Object.assign(errors, model.validate(record, previous));
  if (Object.keys(errors).length) throw validationError_(model.name, errors);
  return record;
}

/** `errors` maps columns to text that follows the label, such as "is required", in the visitor's language. */
function validationError_(name, errors) {
  const summary = Object.entries(errors).map(([column, message]) => `${column} ${message}`).join(', ');
  const error = namedError_('ValidationError', `${name}: ${summary}`);
  error.errors = errors;
  return error;
}

/** Converts input, such as text from a form, to a column's type. Blank becomes null. */
function castValue_(type, value) {
  if (value === null || value === undefined || value === '') return null;
  if (type === 'string') {
    if (typeof value === 'object') throw new Error(t_('problems.notText'));
    return String(value);
  }
  if (type === 'phone') return savedPhone_(value);
  if (type === 'number') {
    const number = typeof value === 'string' && !value.trim() ? NaN : Number(value);
    if (!Number.isFinite(number)) throw new Error(t_('problems.notNumber'));
    return number;
  }
  if (type === 'boolean') {
    const text = String(value).trim().toLowerCase();
    if (text !== 'true' && text !== 'false') throw new Error(t_('problems.notBoolean'));
    return text === 'true';
  }
  // A time typed in a form has no time zone of its own, so it is the church's.
  const isLocal = type === 'datetime' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value);
  const date = isLocal ? Utilities.parseDate(value, APP.timeZone, "yyyy-MM-dd'T'HH:mm") : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(t_('problems.notDate'));
  if (type === 'date') {
    // Rejects days that don't exist, such as 2026-02-30.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || date.toISOString().slice(0, 10) !== value) throw new Error(t_('problems.notDate'));
    return value;
  }
  return date;
}

function sameValue_(a, b) {
  const comparable = (value) => (value && typeof value.getTime === 'function' ? value.getTime() : value);
  return comparable(a) === comparable(b);
}

/** 'OrderItem' -> 'order_item' */
function snakeCase_(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

/** 'OrderItem' -> 'order_items', 'Category' -> 'categories' */
function tableName_(name) {
  const word = snakeCase_(name);
  if (/[^aeiou]y$/.test(word)) return word.replace(/y$/, 'ies');
  return /(s|x|ch|sh)$/.test(word) ? `${word}es` : `${word}s`;
}
