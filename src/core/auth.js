/** Models that exist only when APP.requireUser is on. */
const ACCESS_MODELS_ = ['Role', 'User'];

/**
 * Returns the signed-in user with their role name, or null if they may not
 * use the app. Google handles the sign-in, so there are no passwords here.
 */
function currentUser_() {
  // Blank when Google does not share the visitor's email with the app.
  const email = Session.getActiveUser().getEmail().trim().toLowerCase();
  if (!email) return null;

  const matches = User.all().filter((user) => (user.email || '').trim().toLowerCase() === email);
  if (matches.length > 1) {
    console.warn('Access refused: more than one row in the users tab has the same email.');
  }
  if (matches.length !== 1 || !matches[0].active) return null;

  const role = Role.find(matches[0].role_id);
  return role ? { ...matches[0], role: role.name } : null;
}

/** Checks the `roles` of a page or form, if it has any. */
function canOpen_(route, user) {
  const { roles } = route;
  return !roles || Boolean(user && roles.includes(user.role));
}

function renderNoAccess_() {
  return render_('errors/no_access', {
    title: 'No access',
    email: Session.getActiveUser().getEmail(),
  });
}
