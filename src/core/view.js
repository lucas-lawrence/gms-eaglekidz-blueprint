/**
 * Renders src/views/<view>.html inside the shared layout.
 * Each key in `data` becomes a variable in the view.
 *
 * In views, use <?= value ?> to print data. It escapes HTML.
 * Only use <?!= value ?> for HTML the app generated itself.
 */
function render_(view, data = {}) {
  const title = data.title ? `${data.title} | ${APP.name}` : APP.name;
  currentRequest_.fields = [];
  const content = placeFields_(renderTemplate_(view, data));
  const { page, user } = currentRequest_;
  const html = renderTemplate_('layouts/application', {
    content,
    page,
    user,
    newLanguage: currentRequest_.newLanguage,
    mainMenu: menuFor_(NAVIGATION.main, user),
    footerMenu: menuFor_(NAVIGATION.footer, user),
    loadTime: loadTimeText_(),
  });

  return HtmlService.createHtmlOutput(html)
    .setTitle(title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** How long the page took, for admins and only on the test link that ends in /dev. */
function loadTimeText_() {
  const { user, startedAt, sheetReads = 0 } = currentRequest_;
  if (!startedAt || !user || user.role !== 'admin' || !appUrl_().endsWith('/dev')) return '';
  return t_('footer.loadTime', { seconds: ((Date.now() - startedAt) / 1000).toFixed(1), tabs: sheetReads });
}

/** Renders one view file to an HTML string, without the layout. */
function renderTemplate_(view, data = {}) {
  const template = HtmlService.createTemplateFromFile(`views/${view}`);
  Object.assign(template, data);
  return template.evaluate().getContent();
}

/** Keeps only the menu items this person can open. */
function menuFor_(items, user) {
  if (APP.requireUser !== false && !user) return [];
  return items.filter((item) => hasOwn_(ROUTES, item.page) && canOpen_(ROUTES[item.page], user));
}

/** Returns an icon from src/config/icons.js as HTML. Print it with <?!= ?>. */
function icon_(name) {
  if (!hasOwn_(ICONS, name)) return '';
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

/** First letter of a person's name or email, for their avatar. */
function initial_(user) {
  const [letter = '?'] = (user.name || user.email || '').trim();
  return letter.toUpperCase();
}

/**
 * Returns one form field as HTML. Print it with <?!= ?>.
 *
 *   field_({ name: 'email', label: 'Email', type: 'email', required: true })
 *
 * type: text (default), email, phone, number, textarea, select, toggle, date, datetime
 * Also: value, hint, error, wide (full width), options ([{ value, label }] for select),
 * suggestions (a list of text to pick from or ignore), and autocomplete and
 * inputmode for text fields, as in HTML.
 * Values from `date` and `datetime` columns can be passed as they are.
 */
function field_(options) {
  const settings = {
    type: 'text', label: options.name, value: '', hint: '', error: '', required: false, wide: false, options: [], suggestions: [],
    autocomplete: '', inputmode: '', ...options,
  };
  if (settings.value === null || settings.value === undefined) settings.value = '';
  if (settings.type === 'phone') {
    if (settings.value) settings.value = phoneText_(settings.value);
    settings.hint = settings.hint || t_('forms.phoneHint');
  }
  if (typeof settings.value.getTime === 'function') {
    settings.value = Utilities.formatDate(settings.value, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm");
  }
  const field = { ...settings, id: options.id || `field-${settings.name}` };
  const fields = currentRequest_ && currentRequest_.fields;
  if (!fields) return renderTemplate_('components/fields', { fields: [field], mark: '' });
  fields.push(field);
  return `${fieldMark_()}${fields.length - 1};`;
}

/** Text that stands for a field until placeFields_ runs. Nobody can guess it, so nobody can type one. */
function fieldMark_() {
  return once_('field mark', () => `field-${Utilities.getUuid()}-`);
}

/** Makes all the fields that a view printed, and puts each one in its place. */
function placeFields_(content) {
  const { fields } = currentRequest_;
  currentRequest_.fields = null;
  if (!fields.length) return content;
  const mark = fieldMark_();
  const made = renderTemplate_('components/fields', { fields, mark }).split(mark);
  return content.split(mark).map((part, index) => {
    if (!index) return part;
    const end = part.indexOf(';');
    return made[Number(part.slice(0, end))] + part.slice(end + 1);
  }).join('');
}

/**
 * Returns the search pill for a table. Print it with <?!= ?> inside a
 * <div data-table>, above the table.
 *
 *   tableTools_({
 *     search: 'Search tasks',
 *     views: [{ value: 'open', label: 'Open' }],    // a dropdown that starts on "All"
 *     selected: 'open',                             // starts on this view instead
 *     columns: true,                                // lets people hide columns marked data-optional
 *   })
 *
 * A view shows the rows whose data-view has its value. A row can be in several
 * views, with a space between them: data-view="open mine". Headings marked
 * data-filterable can be filtered from the search box.
 */
function tableTools_({ search = t_('tables.search'), views = [], selected = '', columns = false } = {}) {
  return renderTemplate_('components/table_tools', { search, views, selected, columns });
}

/**
 * Returns a dropdown that opens another page, such as a filter in the address.
 * Print it with <?!= ?>.
 *
 *   linkMenu_({ label: 'Team', options: [{ label: 'All teams', url, isCurrent: true }, ...] })
 */
function linkMenu_({ label, options }) {
  return renderTemplate_('components/link_menu', { label, options, current: options.find(({ isCurrent }) => isCurrent) || options[0] });
}

/**
 * Shows labels and values as HTML. Print it with <?!= ?>.
 *
 *   details_(recordRows_(User, user))                   every column of a record
 *   details_(recordRows_(User, user, ['email']))        only these columns
 *   details_([{ label: 'Total', value: '12', url }])    your own rows; url is optional
 */
function details_(rows) {
  return renderTemplate_('components/details', { rows });
}

/**
 * Turns any record into rows for details_. A column that points to another
 * model shows that record's name, linked if it has a page such as 'roles/show'.
 * List the columns to show only some of them, in that order.
 */
function recordRows_(model, record, columns = null) {
  const { id, ...others } = model.columns;
  const shown = columns || [...Object.keys(others), 'id'];
  return shown.map((column) => {
    const { type, references, choices } = model.columns[column];
    if (choices) return { label: columnLabel_(column), value: choiceLabel_(column, record[column]) };
    if (!references) return { label: columnLabel_(column), value: display_(type, record[column]) };

    const label = columnLabel_(column.replace(/_id$/, ''));
    if (!record[column]) return { label, value: '' };
    const parent = MODELS_[references].find(record[column]);
    if (!parent) return { label, value: t_('common.notFound') };

    const page = `${MODELS_[references].table}/show`;
    const canOpen = canOpenPage_(page);
    return {
      label,
      value: recordName_(MODELS_[references], parent),
      url: canOpen ? urlFor_(page, { id: parent.id }) : '',
    };
  });
}

/** What to call a record: its name or title, or else its first text column. */
function recordName_(model, record) {
  const isText = ([column, { type, references }]) => type === 'string' && !references && column !== 'id';
  const [firstText] = Object.entries(model.columns).find(isText) || ['id'];
  return (model.label && model.label(record)) || record.name || record.title || record[firstText] || record.id;
}

/** Every record's name by id. Use it in lists, so the tab is read only once. */
function namesById_(model) {
  return Object.fromEntries(model.all().map((record) => [record.id, recordName_(model, record)]));
}

/** Every record as choices for a select field. */
function optionsFor_(model) {
  return Object.entries(namesById_(model)).map(([value, label]) => ({ value, label }));
}

/** The name of a value from a column's `choices`, in the visitor's language. */
function choiceLabel_(column, value) {
  if (value === null || value === undefined) return '';
  return hasText_(`choices.${column}.${value}`) ? t_(`choices.${column}.${value}`) : String(value);
}

/** A column's `choices` for a select field. */
function choicesFor_(model, column) {
  return model.columns[column].choices.map((value) => ({ value, label: choiceLabel_(column, value) }));
}

/** Converts a column's value to text for people: '29 Dec 2026', 'Yes'. */
function display_(type, value) {
  if (value === null || value === undefined || value === '') return '';
  if (type === 'boolean') return t_(value ? 'common.yes' : 'common.no');
  if (type === 'phone') return phoneWithFlag_(value);
  if (type === 'date') return dateText_(value);
  if (type === 'datetime') return dateText_(Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm"));
  return String(value);
}

/** '2026-12-29' -> '29 Dec 2026', and '2026-12-29T14:30' -> '29 Dec 2026, 14:30' */
function dateText_(value) {
  const [day, time] = value.split('T');
  const [year, month, date] = day.split('-').map(Number);
  const text = t_('dates.date', { day: date, month: t_('dates.monthsShort')[month - 1], year });
  return time ? t_('dates.dateTime', { date: text, time }) : text;
}

/** A column's name from src/config/locales, or else 'created_at' -> 'Created at' */
function columnLabel_(column) {
  if (hasText_(`columns.${column}`)) return t_(`columns.${column}`);
  const text = column.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
