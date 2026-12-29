let lockHeld_ = false;
/** The tabs that were changed while the lock is held. */
let changedTables_ = new Set();

/** Runs a change while no other request can write. Calls can be nested. */
function withLock_(callback) {
  if (lockHeld_) return callback();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // Throws if another write takes longer than 10 seconds.
  lockHeld_ = true;
  changedTables_ = new Set();
  forgetTables_(); // Someone else may have saved while this waited.
  askAgain_();
  try {
    return callback();
  } finally {
    lockHeld_ = false;
    try {
      SpreadsheetApp.flush(); // Save everything before the next writer starts.
    } finally {
      try {
        dropTableCopies_(changedTables_); // Only after the save, or someone could copy the old rows again.
      } finally {
        lock.releaseLock();
      }
    }
  }
}

/** Returns a tab, or null if it does not exist. */
function findTab_(table) {
  try {
    return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(table);
  } catch (cause) {
    throw namedError_('DatabaseAccessError', `Could not open the Sheet: ${cause.message}`);
  }
}

/**
 * Reads a model's whole tab. A request reads each tab once and remembers it until
 * something is saved there, because every read from Google takes time.
 */
function readTable_(model) {
  const remembered = currentRequest_ && (currentRequest_.tables = currentRequest_.tables || {});
  if (!remembered) {
    if (APP.demo) throw new Error('The demo only reads the Sheet for a page.');
    return readTableNow_(model);
  }
  if (!hasOwn_(remembered, model.table)) {
    const table = readTableOrCopy_(model);
    remembered[model.table] = APP.demo ? { ...table, rows: demoRows_(model, table.rows) } : table;
  }
  const { sheet, headers, rows } = remembered[model.table];
  // Copies, so that changing a record in the code can't change what is remembered.
  return { sheet, headers, rows: rows.map(({ rowNumber, record }) => ({ rowNumber, record: { ...record } })) };
}

/** Makes the next read go to the Sheet again, for one tab or for all of them. */
function forgetTables_(table = null) {
  if (table && lockHeld_) changedTables_.add(table);
  askAgain_('table copies');
  if (!currentRequest_ || !currentRequest_.tables) return;
  if (table) delete currentRequest_.tables[table];
  else currentRequest_.tables = {};
}

/** Reads a tab in one call. Rows without an id are skipped. */
function readTableNow_(model) {
  if (currentRequest_) currentRequest_.sheetReads = (currentRequest_.sheetReads || 0) + 1;
  const sheet = findTab_(model.table);
  if (!sheet) throw namedError_('SetupError', `Tab "${model.table}" is missing. Run setupDatabase.`);

  const [headerRow, ...dataRows] = sheet.getDataRange().getValues();
  const headers = headerRow.map(String);
  const columns = Object.keys(model.columns);
  const missing = columns.filter((column) => !headers.includes(column));
  if (missing.length) {
    throw namedError_('SetupError', `Tab "${model.table}" has no column: ${missing.join(', ')}. Run setupDatabase.`);
  }

  const rows = dataRows
    .map((cells, index) => {
      const record = {};
      columns.forEach((column) => {
        record[column] = fromCell_(model.columns[column].type, cells[headers.indexOf(column)]);
      });
      return { rowNumber: index + 2, record };
    })
    .filter((row) => row.record.id);

  return { sheet, headers, rows };
}

/** Reads a tab that is about to change. Stops before anything is half saved. */
function readTableToWrite_(model) {
  const table = readTable_(model);
  if (!canWrite_(table.sheet)) throw namedError_('ReadOnlyError', `Tab "${model.table}" is protected.`);
  return table;
}

/** Whether a tab's protection lets this visitor change it. */
function canWrite_(sheet) {
  try {
    return sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).every((protection) => protection.canEdit());
  } catch (error) {
    return false; // Google may refuse to list protections to people who can only view.
  }
}

/** Converts a cell to a JavaScript value. Blank or unreadable cells become null. */
function fromCell_(type, cell) {
  if (cell === '' || cell === null || cell === undefined) return null;
  if (type === 'boolean') return String(cell).trim().toLowerCase() === 'true';
  if (type === 'number') return Number.isFinite(Number(cell)) ? Number(cell) : null;
  if (type === 'date' && typeof cell.getTime === 'function') {
    // Sheets stores a day as midnight in the Sheet's own time zone.
    const timeZone = once_('sheet time zone', () => SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone());
    return once_(`day:${cell.getTime()}`, () => Utilities.formatDate(cell, timeZone, 'yyyy-MM-dd'));
  }
  if (type === 'phone') return phoneFromCell_(cell);
  if (type === 'datetime') {
    const date = new Date(cell);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return String(cell);
}

/**
 * Converts a value for saving. The leading apostrophe tells Sheets to keep text
 * as text, so "=SUM(A1)" is not run as a formula and "00123" and "+62" stay complete.
 */
function toCell_(type, value) {
  if (value === null) return '';
  return ['string', 'phone'].includes(type) ? `'${value}` : value;
}

/** Creates a model's tab and any missing headers, then completes rows typed by hand. */
function ensureTab_(model) {
  const sheet = findTab_(model.table)
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet(model.table);

  const width = sheet.getLastColumn();
  const headers = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(String) : [];
  const missing = Object.keys(model.columns).filter((column) => !headers.includes(column));
  if (missing.length) {
    const extra = width + missing.length - sheet.getMaxColumns();
    if (extra > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), extra);
    sheet.getRange(1, width + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    headers.push(...missing);
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const now = new Date();
  const automatic = { id: () => toCell_('string', Utilities.getUuid()), created_at: () => now, updated_at: () => now };
  const isBlank = (cell) => cell === '' || cell === false; // An unticked checkbox is false.
  sheet.getRange(2, 1, lastRow - 1, headers.length).getValues().forEach((cells, index) => {
    const hasData = headers.some((header, i) => hasOwn_(model.columns, header) && !isBlank(cells[i]));
    if (!hasData || cells[headers.indexOf('id')] !== '') return;
    Object.keys(automatic).forEach((column) => {
      const position = headers.indexOf(column);
      if (cells[position] === '') sheet.getRange(index + 2, position + 1).setValue(automatic[column]());
    });
  });
}

/**
 * Deletes the empty rows and columns after a tab's data. A new tab starts with
 * 26,000 cells, and empty ones count towards the Sheet's size limit too.
 */
function trimTab_(table) {
  const sheet = findTab_(table);
  // Keep one empty row. Sheets needs a row below the frozen header, and a row
  // added straight after the header would copy its bold text.
  const rows = Math.max(sheet.getLastRow(), 1) + 1;
  const columns = Math.max(sheet.getLastColumn(), 1);
  const extraRows = sheet.getMaxRows() - rows;
  const extraColumns = sheet.getMaxColumns() - columns;
  if (extraRows > 0) sheet.deleteRows(rows + 1, extraRows);
  if (extraColumns > 0) sheet.deleteColumns(columns + 1, extraColumns);
}

/** Stops other Sheet editors changing a tab. The Sheet's owner always can. */
function protectTab_(table) {
  const sheet = findTab_(table);
  if (sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) return;

  const protection = sheet.protect().setDescription('Controls who can use the app');
  protection.addEditor(Session.getEffectiveUser());
  protection.removeEditors(protection.getEditors());
  if (protection.canDomainEdit()) protection.setDomainEdit(false);
}
