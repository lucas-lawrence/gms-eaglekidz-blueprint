/**
 * Runs the app's own settings, core and model files in Node.js, so scripts can read the
 * models without copying any rules. It never opens the Sheet.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');

function listScripts(folder) {
  return fs.readdirSync(folder, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) return listScripts(file);
      return entry.name.endsWith('.js') ? [file] : [];
    });
}

/** Returns { models, tableName, snakeCase }. */
function loadApp() {
  const context = vm.createContext({ console });
  // The order Apps Script loads them in.
  ['config', 'core', 'models'].flatMap((folder) => listScripts(path.join(ROOT, 'src', folder))).forEach((file) => {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  });
  return vm.runInContext('({ models: Object.values(MODELS_), tableName: tableName_, snakeCase: snakeCase_ })', context);
}

module.exports = { ROOT, loadApp };
