/** The request being handled. Apps Script runs each request separately. */
let currentRequest_ = null;

/** Checks access, finds the controller action for a request and returns its page. */
function handleRequest_(event) {
  const params = (event && event.parameter) || {};
  const page = params.page || DEFAULT_PAGE;
  currentRequest_ = { page, params, user: null };

  try {
    // Anything except an explicit false keeps the check on.
    if (APP.requireUser !== false) {
      currentRequest_.user = currentUser_();
      if (!currentRequest_.user) return usesEmailCode_() ? SignInController.index() : renderNoAccess_();
    }

    // Own keys only, so ?page=constructor is a 404 and not a built-in property.
    if (!hasOwn_(ROUTES, page)) {
      return render_('errors/not_found', { title: 'Page not found' });
    }

    if (!canOpen_(ROUTES[page], currentRequest_.user)) return renderNoAccess_();

    const route = ROUTES[page];
    const action = typeof route === 'function' ? route : route.action;
    return action(currentRequest_);
  } catch (error) {
    // Full details go to the logs. The user sees a general message.
    console.error(`Error on page "${page}": ${(error && error.stack) || error}`);
    if (error && ['DatabaseAccessError', 'Refused'].includes(error.name)) return renderNoAccess_();
    if (error && error.name === 'SetupError') {
      return render_('errors/setup_needed', { title: 'Setup needed' });
    }
    return render_('errors/server_error', { title: 'Something went wrong' });
  }
}

/**
 * Checks access and runs a form's action. Returns plain data for the browser:
 * { saved: true, message, links } or { saved: false, message, errors }.
 */
function handleForm_(name, values) {
  const refuse = (message, errors = {}) => ({ saved: false, message, errors });
  const noAccess = 'Not saved. You don\'t have access to this form.';
  const params = Object.fromEntries(
    Object.entries(values || {}).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  );
  currentRequest_ = { page: name, params, user: null };

  try {
    if (!hasOwn_(FORMS, name)) return refuse(noAccess);
    const form = FORMS[name];
    if (APP.requireUser !== false && form.signedOut !== true) {
      currentRequest_.user = currentUser_();
      if (!currentRequest_.user) return refuse(noAccess);
    }
    if (!canOpen_(form, currentRequest_.user)) return refuse(noAccess);

    const action = typeof form === 'function' ? form : form.action;
    return { ...action(currentRequest_), saved: true };
  } catch (error) {
    const kind = error && error.name;
    if (kind === 'ValidationError') return refuse('Not saved. Check the fields below.', error.errors);
    if (kind === 'Refused') return refuse(error.message);
    if (kind === 'RecordNotFound') return refuse('Not saved. This record no longer exists.');
    if (kind === 'RecordInUse') return refuse(`Not saved. ${error.message}`);

    console.error(`Error in form "${name}": ${(error && error.stack) || error}`);
    // Google's own message is the only sign that a visitor can only view the Sheet.
    if (kind === 'ReadOnlyError' || /permission|protected/i.test(error && error.message)) {
      return refuse('Not saved. Your Google account can\'t change this data. Ask the owner of the Sheet for edit access.');
    }
    return refuse('Something went wrong, so this may not be saved. Check before trying again.');
  }
}

/** Builds a link to a page: urlFor_('products/show', { id: 'abc' }) */
function urlFor_(page, params = {}) {
  const query = Object.entries({ page, ...params })
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${ScriptApp.getService().getUrl()}?${query}`;
}
