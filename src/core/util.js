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
