function hasOwn_(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/** Creates an error that other code can recognise by its name. */
function namedError_(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}

/** Today in the app's time zone, as '2026-12-29'. */
function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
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
