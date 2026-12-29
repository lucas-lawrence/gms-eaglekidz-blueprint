/** The request being handled. Apps Script runs each request separately. */
let currentRequest_ = null;

/** Checks access, finds the controller action for a request and returns its page. */
function handleRequest_(event) {
  const params = (event && event.parameter) || {};
  const page = params.page || DEFAULT_PAGE;
  // Set only when the page was opened from a language link.
  const newLanguage = isLanguage_(params.lang) ? params.lang : '';
  currentRequest_ = { page, params, user: null, language: newLanguage, newLanguage, startedAt: Date.now() };

  try {
    if (churchProblem_()) throw namedError_('SetupError', churchProblem_());

    // Anything except an explicit false keeps the check on.
    if (APP.demo) {
      currentRequest_.user = demoVisitor_();
    } else if (APP.requireUser !== false) {
      currentRequest_.user = currentUser_();
      currentRequest_.language = newLanguage; // Their own choice may differ from the visitor's.
      if (!currentRequest_.user) return usesEmailCode_() ? SignInController.index() : renderNoAccess_();
    }

    // Own keys only, so ?page=constructor is a 404 and not a built-in property.
    if (!hasOwn_(ROUTES, page) || isLeftOut_(ROUTES[page])) {
      return render_('errors/not_found', { title: t_('errors.notFound') });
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
      return render_('errors/setup_needed', { title: t_('errors.setup') });
    }
    return render_('errors/server_error', { title: t_('errors.server') });
  } finally {
    saveTableCopies_();
  }
}

/**
 * Checks access and runs a form's action. Returns plain data for the browser:
 * { saved: true, message, links } or { saved: false, message, errors }.
 */
function handleForm_(name, values) {
  const refuse = (message, errors = {}) => ({ saved: false, message, errors });
  // The page sends its own language, so messages match what is on the screen.
  const { lang, ...fields } = values || {};
  const params = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  );
  currentRequest_ = { page: name, params, user: null, language: isLanguage_(lang) ? lang : '' };

  try {
    // Before anything else, so that no form can save or send something in the demo.
    if (APP.demo) return refuse(t_('demo.notSaved'));
    if (churchProblem_() || !hasOwn_(FORMS, name)) return refuse(t_('forms.noAccess'));
    const form = FORMS[name];
    if (APP.requireUser !== false && form.signedOut !== true) {
      currentRequest_.user = currentUser_();
      if (!currentRequest_.user) return refuse(t_('forms.noAccess'));
    }
    if (!canOpen_(form, currentRequest_.user)) return refuse(t_('forms.noAccess'));

    const action = typeof form === 'function' ? form : form.action;
    return { ...action(currentRequest_), saved: true };
  } catch (error) {
    const kind = error && error.name;
    if (kind === 'ValidationError') return refuse(t_('forms.checkFields'), error.errors);
    if (kind === 'Refused') return refuse(error.message);
    if (kind === 'RecordNotFound') return refuse(t_('forms.recordGone'));
    if (kind === 'RecordInUse') return refuse(t_('forms.inUse', { table: error.table }));

    console.error(`Error in form "${name}": ${(error && error.stack) || error}`);
    // Google's own message is the only sign that a visitor can only view the Sheet.
    if (kind === 'ReadOnlyError' || /permission|protected/i.test(error && error.message)) {
      return refuse(t_('forms.readOnly'));
    }
    return refuse(t_('forms.error'));
  }
}

/** Builds a link to a page: urlFor_('products/show', { id: 'abc' }) */
function urlFor_(page, params = {}) {
  // Until a new language is saved, links carry it so the next page matches.
  const lang = currentRequest_ && currentRequest_.newLanguage ? { lang: currentRequest_.newLanguage } : {};
  const query = Object.entries({ page, ...lang, ...params })
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${appUrl_()}?${query}`;
}

function appUrl_() {
  return once_('app url', () => ScriptApp.getService().getUrl());
}

/** Whether this is the test link, which only people who can edit the script can open. */
function isDevLink_() {
  return appUrl_().endsWith('/dev');
}
