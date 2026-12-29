/** Every other language falls back to this one. */
const BASE_LANGUAGE_ = 'en';
const LANGUAGE_DAYS_ = 60;

/**
 * Returns text in the visitor's language: t_('users.added', { email }).
 * The key is a place in src/config/locales/en.js. Text without a match is
 * returned as it is, so a plain label also works.
 */
function t_(key, values = {}) {
  const text = findText_(language_(), key) || findText_(BASE_LANGUAGE_, key);
  return typeof text === 'string' ? fillText_(text, values) : text || key;
}

/** Whether there is text for a key, so names from the code can have a translation. */
function hasText_(key) {
  return Boolean(findText_(language_(), key) || findText_(BASE_LANGUAGE_, key));
}

/** One group of text for a <script>. Print it with <?!= ?>. */
function textJson_(group) {
  const text = { ...findText_(BASE_LANGUAGE_, group), ...findText_(language_(), group) };
  return JSON.stringify(text).replace(/</g, '\\u003c');
}

function findText_(language, key) {
  return String(key).split('.').reduce(
    (group, part) => (group && typeof group === 'object' && hasOwn_(group, part) ? group[part] : undefined),
    LANGUAGES[language].text()
  );
}

function fillText_(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, name) => (hasOwn_(values, name) ? String(values[name]) : match));
}

function isLanguage_(code) {
  return APP.languages.includes(code);
}

/** The language for this request: 'en', 'id'. */
function language_() {
  if (!currentRequest_) return APP.languages[0];
  if (!currentRequest_.language) currentRequest_.language = savedLanguage_(currentRequest_.user) || APP.languages[0];
  return currentRequest_.language;
}

/** Links to this page in every language people can choose. */
function languageLinks_() {
  const { page, lang, ...params } = currentRequest_.params;
  return APP.languages.map((code) => ({
    code,
    name: LANGUAGES[code].name,
    isCurrent: code === language_(),
    url: urlFor_(currentRequest_.page, { ...params, lang: code }),
  }));
}

/** The person's own choice, or else the last one made by this visitor. */
function savedLanguage_(user) {
  if (APP.languages.length < 2 || APP.demo) return null; // In the demo, only links carry it.
  try {
    const store = PropertiesService.getScriptProperties();
    const saved = user ? store.getProperty(`language:user:${user.id}`) : null;
    if (isLanguage_(saved)) return saved;

    const visitor = languageVisitor_();
    const { language } = (visitor && readJson_(store.getProperty(visitor))) || {};
    return isLanguage_(language) ? language : null;
  } catch (error) {
    // Text must always show, even if Google can't be reached for the choice.
    console.warn(`Could not read the language: ${error && error.message}`);
    return null;
  }
}

function saveLanguage_(language, user) {
  if (!isLanguage_(language)) throw new Error('Unknown language.');
  const store = PropertiesService.getScriptProperties();
  if (user && store.getProperty(`language:user:${user.id}`) !== language) {
    store.setProperty(`language:user:${user.id}`, language);
  }

  // Also for the visitor, so the sign-in page uses it.
  const visitor = languageVisitor_();
  if (!visitor) return;
  Object.entries(store.getProperties()).forEach(([name, value]) => {
    if (name.startsWith('language:visitor:') && !((readJson_(value) || {}).expires > Date.now())) store.deleteProperty(name);
  });
  store.setProperty(visitor, JSON.stringify({ language, expires: Date.now() + LANGUAGE_DAYS_ * 86400000 }));
}

function languageVisitor_() {
  return Session.getTemporaryActiveUserKey() ? `language:visitor:${visitorKey_()}` : null;
}
