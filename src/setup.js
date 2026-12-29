/**
 * Prepares the Sheet. Run it from the script editor after the first push and
 * whenever a model changes. It is safe to run again: it adds what is missing
 * and never renames anything or deletes data. It only removes empty rows and
 * columns after the data, to save space.
 */
function setupDatabase() {
  // Google lets people approve only some permissions. This asks for the rest.
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);

  // This name has no underscore so the editor can run it, which means browsers
  // can call it too. When the app runs as its owner, this check stops visitors.
  const email = Session.getEffectiveUser().getEmail();
  if (!email || Session.getActiveUser().getEmail() !== email) {
    throw new Error('Run setupDatabase from the script editor.');
  }

  if (!hasOwn_(COUNTRIES, APP.country)) {
    throw new Error(`Set country in src/config/app.js to one of these: ${Object.keys(COUNTRIES).join(', ')}.`);
  }

  withLock_(() => {
    const models = Object.values(MODELS_)
      .filter((model) => APP.requireUser !== false || !ACCESS_MODELS_.includes(model.name));
    models.forEach(ensureTab_);
    if (APP.requireUser !== false) setupAccess_(email);
    if (!Ministry.all().length) Ministry.createAll(FIRST_MINISTRIES);
    models.forEach((model) => trimTab_(model.table));
    models.forEach((model) => forgetTables_(model.table)); // Rows typed by hand may have changed.
  });
  console.log('Database is ready.');
}

/** Creates the starting roles and first admin, and locks the access tabs. */
function setupAccess_(email) {
  ['admin', 'member'].forEach((name) => {
    if (!Role.where({ name }).length) Role.create({ name });
  });
  if (!User.all().length) {
    const [admin] = Role.where({ name: 'admin' });
    User.create({ email, role_id: admin.id });
  }
  ACCESS_MODELS_.forEach((name) => protectTab_(MODELS_[name].table));
}
