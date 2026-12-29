/**
 * The line below limits the app's permission to its own Sheet, not every
 * spreadsheet in the user's account.
 *
 * @OnlyCurrentDoc
 */

/**
 * Entry point. Apps Script calls this when someone opens the web app.
 *
 * Browser code can call any global function through google.script.run unless
 * its name ends in an underscore. End helper names with `_` to keep them private.
 */
function doGet(event) {
  return handleRequest_(event);
}

/**
 * Entry point for every form. `name` is a key in FORMS in src/config/routes.js.
 * Anyone who can open the app can call this from their browser with any values,
 * so handleForm_ checks the user and their role every time.
 */
function submitForm(name, values) {
  return handleForm_(name, values);
}
