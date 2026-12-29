/** Models that exist only when APP.requireUser is on. */
const ACCESS_MODELS_ = ['Role', 'User'];

/** Returns the signed-in user with their role name, or null if they may not use the app. */
function currentUser_() {
  // A code comes first, so the owner can also switch to another account.
  const remembered = usesEmailCode_() ? rememberedUser_() : null;
  if (remembered) return remembered;

  // Google shares the email when the app runs as the visitor. When it runs as
  // its owner, it shares only the owner's, or that of people in the same Workspace.
  return findUser_(Session.getActiveUser().getEmail());
}

/** Returns the active user with this email and their role name, or null. */
function findUser_(address) {
  const email = cleanEmail_(address);
  if (!email) return null;

  const matches = User.all().filter((user) => cleanEmail_(user.email) === email);
  if (matches.length > 1) {
    console.warn('Access refused: more than one row in the users tab has the same email.');
  }
  if (matches.length !== 1 || !matches[0].active) return null;

  const role = Role.find(matches[0].role_id);
  return role ? { ...matches[0], role: role.name } : null;
}

function cleanEmail_(email) {
  return String(email || '').trim().toLowerCase();
}

/** Whether this link doesn't have a page at all: see `demo` and `devOnly` in src/config/routes.js. */
function isLeftOut_(route) {
  return (APP.demo === true && route.demo === false) || (route.devOnly === true && !isDevLink_());
}

/**
 * Checks who may open a page or form. `roles` lists the roles that always may.
 * `allow` is a function that decides for everyone else who is signed in.
 */
function canOpen_(route, user) {
  if (isLeftOut_(route)) return false;
  const { roles, allow } = route;
  if (!roles && !allow) return true;
  if (!user) return false;
  return Boolean((roles && roles.includes(user.role)) || (allow && allow(user)));
}

/** Whether the signed-in user may open a page. Use it to hide links that would not work. */
function canOpenPage_(page) {
  return hasOwn_(ROUTES, page) && canOpen_(ROUTES[page], currentRequest_.user);
}

function renderNoAccess_() {
  return render_('errors/no_access', {
    title: t_('errors.noAccessTitle'),
    email: currentRequest_.user ? currentRequest_.user.email : Session.getActiveUser().getEmail(),
  });
}
