/**
 * The public demo: anyone can look around, but nothing can be saved. It shows only
 * the example records, whatever else is in the Sheet. See docs/guides/demo.md.
 */

/** Models without anything personal, so the demo shows all their records. */
const DEMO_OPEN_MODELS_ = ['Role', 'Ministry'];

/** Everyone who opens the demo. They see what an admin sees, but have no account. */
function demoVisitor_() {
  return { id: 'demo', name: '', email: '', person_id: null, role: 'admin', active: true };
}

/** Whether a page is left out of the demo, with `demo: false` in src/config/routes.js. */
function isClosedInDemo_(route) {
  return APP.demo === true && route.demo === false;
}

/**
 * Leaves out every row that isn't an example record. A row that links records, such
 * as a membership, needs all of its records to be examples. Users never are.
 */
function demoRows_(model, rows) {
  if (DEMO_OPEN_MODELS_.includes(model.name)) return rows;
  const examples = once_('demo records', () => (
    Object.fromEntries(Object.entries(exampleIds_() || {}).map(([name, ids]) => [name, new Set(ids)]))
  ));
  const isShown = (name, id) => DEMO_OPEN_MODELS_.includes(name) || (hasOwn_(examples, name) && examples[name].has(id));
  const links = Object.entries(model.columns).filter(([, { references }]) => references);
  const owners = links.filter(([, { required }]) => required);
  const isLink = owners.some(([, { references }]) => !DEMO_OPEN_MODELS_.includes(references));

  return rows
    .filter(({ record }) => (isLink
      ? owners.every(([column, { references }]) => isShown(references, record[column]))
      : isShown(model.name, record.id)))
    .map(({ rowNumber, record }) => {
      const hidden = links.filter(([column, { references }]) => record[column] && !isShown(references, record[column]));
      return { rowNumber, record: { ...record, ...Object.fromEntries(hidden.map(([column]) => [column, null])) } };
    });
}
