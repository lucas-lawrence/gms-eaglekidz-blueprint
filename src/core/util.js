function hasOwn_(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/** Creates an error that other code can recognise by its name. */
function namedError_(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}
