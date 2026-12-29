/**
 * Copies of the tabs in Google's script cache, because reading them from the
 * Sheet is the slowest part of a page. One call gets all the copies.
 *
 * Saving in the app drops the copy of each changed tab at once. Only something
 * typed straight into the Sheet can take up to TABLE_COPY_SECONDS_ to show.
 *
 * Every copy carries the stamp its tab had before it was read. Saving gives the
 * tab a new stamp, so a copy of older rows never counts, even if it is finished
 * later. Forms read the Sheet itself while they save, never a copy.
 */
const TABLE_COPY_SECONDS_ = 300;
const TABLE_STAMP_SECONDS_ = 21600; // The longest that Google allows.
/** Google allows 100 KB for each value, and one character can take 3 bytes. */
const TABLE_COPY_PART_ = 30000;
/** Always read from the Sheet, so taking away someone's access there works at once. */
const NEVER_COPIED_ = ['User'];

function readTableOrCopy_(model) {
  if (lockHeld_ || NEVER_COPIED_.includes(model.name)) return readTableNow_(model);
  const copies = tableCopies_();
  const rows = copies && copiedRows_(model, copies);
  if (rows) return { sheet: null, headers: null, rows };

  const table = readTableNow_(model);
  if (copies) (currentRequest_.newCopies = currentRequest_.newCopies || []).push({ model, rows: table.rows, stamp: copies[stampKey_(model.table)] });
  return table;
}

/** Every tab's stamp and the start of its copy, or null if Google's cache doesn't work. */
function tableCopies_() {
  return once_('table copies', () => {
    try {
      const cache = CacheService.getScriptCache();
      const models = Object.values(MODELS_).filter(({ name }) => !NEVER_COPIED_.includes(name));
      const copies = cache.getAll(models.flatMap((model) => [stampKey_(model.table), copyKey_(model)]));
      // A tab needs its stamp before it is read.
      const missing = models.map(({ table }) => stampKey_(table)).filter((key) => !copies[key]);
      const stamps = Object.fromEntries(missing.map((key) => [key, Utilities.getUuid()]));
      if (missing.length) cache.putAll(stamps, TABLE_STAMP_SECONDS_);
      return { ...copies, ...stamps };
    } catch (error) {
      console.warn(`Could not use the copies of the tabs: ${error && error.message}`);
      return null;
    }
  });
}

/** The rows of a copy, or null if there is none or it is out of date. */
function copiedRows_(model, copies) {
  try {
    const key = copyKey_(model);
    const copy = readJson_(copies[key]);
    if (!copy || copy.stamp !== copies[stampKey_(model.table)]) return null;

    const others = Array.from({ length: copy.parts - 1 }, (_, index) => `${key}:${copy.id}:${index + 1}`);
    const found = others.length ? CacheService.getScriptCache().getAll(others) : {};
    if (others.some((name) => !found[name])) return null;
    const columns = Object.entries(model.columns);
    return JSON.parse([copy.text, ...others.map((name) => found[name])].join('')).map(([rowNumber, ...cells]) => ({
      rowNumber,
      record: Object.fromEntries(columns.map(([column, { type }], index) => (
        [column, type === 'datetime' && cells[index] !== null ? new Date(cells[index]) : cells[index]]
      ))),
    }));
  } catch (error) {
    console.warn(`Could not read the copy of "${model.table}": ${error && error.message}`);
    return null;
  }
}

/** Saves copies of the tabs this page had to read. Called once the page is ready. */
function saveTableCopies_() {
  const list = (currentRequest_ && currentRequest_.newCopies) || [];
  if (!list.length) return;
  currentRequest_.newCopies = [];
  try {
    const values = {};
    list.forEach(({ model, rows, stamp }) => {
      const columns = Object.keys(model.columns);
      const text = JSON.stringify(rows.map(({ rowNumber, record }) => [rowNumber, ...columns.map((column) => {
        const value = record[column];
        return value && typeof value.getTime === 'function' ? value.getTime() : value;
      })]));
      const parts = [];
      for (let start = 0; start < text.length; start += TABLE_COPY_PART_) parts.push(text.slice(start, start + TABLE_COPY_PART_));
      const key = copyKey_(model);
      const id = Utilities.getUuid();
      values[key] = JSON.stringify({ stamp, id, parts: parts.length, text: parts[0] });
      parts.slice(1).forEach((part, index) => { values[`${key}:${id}:${index + 1}`] = part; });
    });
    CacheService.getScriptCache().putAll(values, TABLE_COPY_SECONDS_);
  } catch (error) {
    // The page is fine without them. The next one reads the Sheet again.
    console.warn(`Could not save the copies of the tabs: ${error && error.message}`);
  }
}

/** Gives tabs a new stamp after a change, so their old copies no longer count. */
function dropTableCopies_(tables) {
  if (!tables.size) return;
  const keys = Array.from(tables, stampKey_);
  const cache = CacheService.getScriptCache();
  try {
    cache.putAll(Object.fromEntries(keys.map((key) => [key, Utilities.getUuid()])), TABLE_STAMP_SECONDS_);
  } catch (error) {
    console.warn(`Could not renew the stamps: ${error && error.message}`);
    cache.removeAll(keys);
  }
}

function stampKey_(table) {
  return `table-stamp:${table}`;
}

/** The columns are part of the key, so code with other columns never uses this copy. */
function copyKey_({ table, columns }) {
  const shape = Object.entries(columns).map(([column, { type }]) => `${column}:${type}`).join();
  const hash = Array.from(shape).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  return `table-copy:${table}:${hash.toString(36)}`;
}
