function hasOwn_(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/** Creates an error that other code can recognise by its name. */
function namedError_(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}

/**
 * Remembers an answer for the rest of this request: once_('today', () => ...).
 * Every call to one of Google's services takes time, even a small one.
 */
function once_(name, work) {
  if (!currentRequest_) return work();
  const answers = currentRequest_.answers = currentRequest_.answers || {};
  if (!hasOwn_(answers, name)) answers[name] = work();
  return answers[name];
}

/** Makes once_ ask again, for one answer or for all of them. */
function askAgain_(name = null) {
  if (!currentRequest_ || !currentRequest_.answers) return;
  if (name) delete currentRequest_.answers[name];
  else currentRequest_.answers = {};
}

/** Today in the church's time zone, as '2026-12-29'. */
function today_() {
  return once_('today', () => Utilities.formatDate(new Date(), APP.timeZone, 'yyyy-MM-dd'));
}

function isTimeZone_(name) {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: name }));
  } catch (error) {
    return error.name !== 'RangeError'; // That is the error for a name that doesn't exist.
  }
}

/** What makes two names the same: "St. Hilda's" and "st hildas" are one. */
function nameKey_(name) {
  return String(name || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** A date some months later. A day that doesn't exist becomes the last of the month: '2026-08-31' + 6 -> '2027-02-28'. */
function addMonths_(date, months) {
  const [year, month, day] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0));
  last.setUTCDate(Math.min(day, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}

/** A date some days later, or earlier with a negative number. */
function shiftDays_(date, days) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}

/** Full months between two dates. */
function monthsBetween_(start, end) {
  const months = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7));
  return addMonths_(start, months) > end ? months - 1 : months;
}
