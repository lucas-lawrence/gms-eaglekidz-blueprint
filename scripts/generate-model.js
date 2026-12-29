#!/usr/bin/env node
/**
 * Creates a model with its pages: a list with search and filters, a view page,
 * and a form to add and edit. Run it with --help to see how.
 *
 * It needs Node.js but no packages. It never replaces a file, and it checks
 * everything before it writes anything.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, loadApp } = require('./lib/load-app');

const HELP = `Create a model and its pages.

  node scripts/generate-model.js <Name> <column:type[:rule]>... [options]

Example:
  node scripts/generate-model.js Member name:string email:email:unique joined_on:date

Types:
  string      one line of text
  text        several lines of text
  email       an email address
  phone       a phone number with its country code
  number      any number
  boolean     yes or no
  date        a day
  datetime    a day and a time
  references  another model, for example project:references

Rules:
  required    must be filled in
  unique      no two rows can have the same value

Every record needs a name to show in lists. That is the column called name or
title, or else the first string or email column. It is always required.

Options:
  --roles admin,member   who can open and save these pages (default: admin)
  --roles everyone       everyone who can open the app
  --model-only           create the model without pages
`;

const FIELD_TYPES = {
  string: { column: 'string', input: 'text' },
  text: { column: 'string', input: 'textarea' },
  email: { column: 'string', input: 'email' },
  phone: { column: 'phone', input: 'phone' },
  number: { column: 'number', input: 'number' },
  boolean: { column: 'boolean', input: 'toggle' },
  date: { column: 'date', input: 'date' },
  datetime: { column: 'datetime', input: 'datetime' },
  references: { column: 'string', input: 'select' },
};
const NAME_TYPES = ['string', 'email'];
const AUTOMATIC_COLUMNS = ['id', 'created_at', 'updated_at'];
const STARTING_ROLES = ['admin', 'member'];

/** A mistake in the command, shown without a stack trace. */
class UsageError extends Error {}

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const words = (snake) => snake.replace(/_/g, ' ');
const pascal = (snake) => snake.split('_').map(sentence).join('');

function readCommand(args, app) {
  const positional = [];
  let roles = ['admin'];
  let modelOnly = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--model-only') {
      modelOnly = true;
    } else if (arg === '--roles') {
      index += 1;
      roles = (args[index] || '').split(',').map((role) => role.trim()).filter(Boolean);
      if (!roles.length || !roles.every((role) => /^[A-Za-z][\w-]*$/.test(role))) {
        throw new UsageError('After --roles, list role names such as admin,member, or write everyone.');
      }
      if (roles.includes('everyone')) roles = null;
    } else if (arg.startsWith('-')) {
      throw new UsageError(`Unknown option "${arg}".`);
    } else {
      positional.push(arg);
    }
  }

  const [name, ...columnArgs] = positional;
  checkName(name, app);
  const columns = columnArgs.map((text) => readColumn(text, name, app));
  columns.forEach(({ key }, index) => {
    if (columns.findIndex((column) => column.key === key) !== index) throw new UsageError(`"${key}" is listed twice.`);
  });

  // Prefers the same columns as recordName_ in src/core/view.js.
  const nameable = columns.filter(({ type }) => NAME_TYPES.includes(type));
  const main = nameable.find(({ key }) => key === 'name') || nameable.find(({ key }) => key === 'title') || nameable[0];
  if (!main) throw new UsageError('Add at least one string or email column, such as name:string. Lists use it as the record\'s name.');
  main.required = true;
  return { name, columns: [main, ...columns.filter((column) => column !== main)], main, roles, modelOnly };
}

function checkName(name, { models, tableName }) {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name || '')) {
    throw new UsageError('Start with a model name in the singular, such as Member or OrderItem.');
  }
  if (/[^sui]s$/i.test(name)) {
    throw new UsageError(`"${name}" looks like a plural. Use the singular, such as ${name.slice(0, -1)}, and the tab name becomes plural by itself.`);
  }
  // A model is a global constant, so it must not hide a built-in name.
  const builtIn = vm.runInNewContext('Object.getOwnPropertyNames(globalThis)');
  const google = ['Browser', 'Charts', 'Jdbc', 'Logger', 'Maps', 'Session', 'Utilities'];
  if (builtIn.includes(name) || google.includes(name) || /(App|Service)$/.test(name)) {
    throw new UsageError(`"${name}" is already used by JavaScript or Google. Choose a longer name, such as Team${name}.`);
  }
  if (models.some((model) => model.name === name || model.table === tableName(name))) {
    throw new UsageError(`There is already a model for "${tableName(name)}".`);
  }
}

function readColumn(text, modelName, { models, snakeCase }) {
  const [name, type, ...rules] = text.split(':');
  if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(name)) {
    throw new UsageError(`"${name}" is not a valid column name. Use small letters and underscores, such as joined_on.`);
  }
  if (AUTOMATIC_COLUMNS.includes(name)) throw new UsageError(`"${name}" is added automatically. Leave it out.`);
  if (!Object.hasOwn(FIELD_TYPES, type || '')) {
    throw new UsageError(`"${text}" needs a type: ${Object.keys(FIELD_TYPES).join(', ')}.`);
  }
  const unknown = rules.find((rule) => !['required', 'unique'].includes(rule));
  if (unknown !== undefined) throw new UsageError(`"${unknown}" in "${text}" is not a rule. Use required or unique.`);

  const column = { key: name, type, label: sentence(words(name)), required: rules.includes('required'), unique: rules.includes('unique') };
  if (type !== 'references') return column;

  if (rules.length) throw new UsageError(`"${name}:references" takes no rules. It is always required.`);
  const parent = models.find((model) => snakeCase(model.name) === name);
  if (name === snakeCase(modelName)) throw new UsageError(`A ${modelName} can't point to itself, because the first one could never be saved.`);
  if (!parent) throw new UsageError(`There is no model called ${pascal(name)} yet. Create it first.`);
  return { ...column, key: `${name}_id`, required: true, parent: parent.name, namesVariable: `${parent.name.charAt(0).toLowerCase()}${parent.name.slice(1)}Names` };
}

function modelFile({ name, columns }) {
  const lines = columns.filter(({ parent }) => !parent).map(({ key, type, required, unique }) => {
    const options = [`type: '${FIELD_TYPES[type].column}'`];
    if (required) options.push('required: true');
    if (unique) options.push('unique: true');
    if (type === 'email') options.push('pattern: /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/');
    if (type === 'boolean') options.push('default: false');
    return `    ${key}: { ${options.join(', ')} },`;
  });
  const parents = columns.filter(({ parent }) => parent).map(({ parent }) => `'${parent}'`);
  return `const ${name} = defineModel_('${name}', {
  columns: {
${lines.join('\n')}
  },${parents.length ? `\n  belongsTo: [${parents.join(', ')}],` : ''}
});
`;
}

function controllerFile({ name, columns, page, controller, one, many }) {
  const parents = columns.filter(({ parent }) => parent);
  const names = parents.map(({ parent, namesVariable }) => `\n      ${namesVariable}: namesById_(${parent}),`).join('');
  const choices = parents.map(({ parent, key }) => `\n    ${key}_options: optionsFor_(${parent}),`).join('');
  return `const ${controller} = {
  index(request) {
    return render_('${page}/index', {
      title: '${sentence(many)}',
      records: ${name}.all(),
      canEdit: ${name}.canWrite(),${names}
    });
  },

  show(request) {
    const record = ${name}.find(request.params.id);
    if (!record) return render_('errors/not_found', { title: 'Page not found' });
    return render_('${page}/show', { title: recordName_(${name}, record), record, canEdit: ${name}.canWrite() });
  },

  add(request) {
    return show${name}Form_({});
  },

  edit(request) {
    const record = ${name}.find(request.params.id);
    if (!record) return render_('errors/not_found', { title: 'Page not found' });
    return show${name}Form_(record);
  },

  /** Adds a record, or changes one if the form sent an id. */
  save(request) {
    const { params } = request;
    const attributes = {
${columns.map(({ key }) => `      ${key}: params.${key},`).join('\n')}
    };
    const record = params.id ? ${name}.update(params.id, attributes) : ${name}.create(attributes);

    const links = [
      { label: 'Back to ${many}', url: urlFor_('${page}') },
      { label: 'View ${one}', url: urlFor_('${page}/show', { id: record.id }) },
    ];
    if (params.id) return { message: 'Changes saved.', links };
    return { message: '${sentence(one)} added.', links: [...links, { label: 'Add another', url: urlFor_('${page}/new') }] };
  },
};

function show${name}Form_(record) {
  return render_('${page}/form', {
    title: record.id ? 'Edit ${one}' : 'Add ${one}',
    record,${choices}
  });
}
`;
}

function indexView({ columns, main, page, one, many }) {
  const listed = columns.filter(({ type }) => type !== 'text');
  const headings = listed.map((column) => {
    const number = column.type === 'number' ? ' class="number"' : '';
    const filterable = ['boolean', 'references'].includes(column.type) ? ' data-filterable' : '';
    return `          <th${number} data-sort${filterable}>${column.label}</th>`;
  });
  const cells = listed.map((column) => {
    const { key, type } = column;
    if (column === main) return `<td><a class="row-link" href="<?= urlFor_('${page}/show', { id: record.id }) ?>"><?= record.${key} || 'No ${words(key)}' ?></a></td>`;
    if (type === 'references') return `<td><?= ${column.namesVariable}[record.${key}] || '' ?></td>`;
    if (type === 'number') return `<td class="number"><?= display_('number', record.${key}) ?></td>`;
    if (type === 'date') return `<td data-value="<?= record.${key} || '' ?>"><?= display_('date', record.${key}) ?></td>`;
    if (type === 'datetime') return `<td data-value="<?= record.${key} ? record.${key}.toISOString() : '' ?>"><?= display_('datetime', record.${key}) ?></td>`;
    return `<td><?= display_('${FIELD_TYPES[type].column}', record.${key}) ?></td>`;
  }).map((cell) => `          ${cell}`);

  return `<div class="page-header">
  <h1>${sentence(many)}</h1>
  <? if (canEdit) { ?>
  <div class="page-actions"><a class="button primary" href="<?= urlFor_('${page}/new') ?>">Add ${one}</a></div>
  <? } ?>
</div>
<? if (!canEdit) { ?>
<p class="message">You can see this list but not change it. Ask the owner of the Sheet for edit access.</p>
<? } ?>
<? if (!records.length) { ?>
<p class="message">No ${many} yet.</p>
<? } else { ?>
<div class="data-table" data-table>
  <?!= tableTools_({ search: 'Search ${many}' }) ?>
  <div class="table-card">
    <table>
      <thead>
        <tr>
${headings.join('\n')}
          <? if (canEdit) { ?><th><span class="visually-hidden">Actions</span></th><? } ?>
        </tr>
      </thead>
      <tbody>
        <? records.forEach((record) => { ?>
        <tr class="clickable">
${cells.join('\n')}
          <? if (canEdit) { ?><td class="number"><a class="icon-button" href="<?= urlFor_('${page}/edit', { id: record.id }) ?>" aria-label="Edit <?= record.${main.key} || '${one}' ?>" title="Edit"><?!= icon_('pencil') ?></a></td><? } ?>
        </tr>
        <? }); ?>
      </tbody>
    </table>
  </div>
</div>
<? } ?>
`;
}

function showView({ name, page, one, many }) {
  return `<div class="page-header">
  <h1><?= recordName_(${name}, record) ?></h1>
  <p class="muted">${sentence(one)}</p>
  <? if (canEdit) { ?>
  <div class="page-actions"><a class="button primary" href="<?= urlFor_('${page}/edit', { id: record.id }) ?>">Edit</a></div>
  <? } ?>
</div>
<?!= details_(recordRows_(${name}, record)) ?>
<div class="row">
  <a class="button" href="<?= urlFor_('${page}') ?>">Back to ${many}</a>
</div>
`;
}

function formView({ columns, page, one }) {
  const fields = columns.map(({ key, type, label, required, parent }) => {
    const options = [`name: '${key}'`, `label: '${label}'`];
    if (FIELD_TYPES[type].input !== 'text') options.push(`type: '${FIELD_TYPES[type].input}'`);
    options.push(`value: record.${key}`);
    if (required) options.push('required: true');
    if (type === 'text') options.push('wide: true');
    if (parent) options.push(`options: ${key}_options`);
    return `    <?!= field_({ ${options.join(', ')} }) ?>`;
  });
  return `<div class="page-header">
  <h1><?= record.id ? 'Edit ${one}' : 'Add ${one}' ?></h1>
</div>
<form class="card form" data-form="${page}/save">
  <input type="hidden" name="id" value="<?= record.id || '' ?>">
  <div class="form-grid">
${fields.join('\n')}
  </div>
  <div class="row">
    <button class="button primary" type="submit">Save</button>
    <a class="button" href="<?= urlFor_('${page}') ?>">Cancel</a>
  </div>
</form>
`;
}

/** Adds lines at the end of a block, such as `const ROUTES = {` ... `};`. */
function addToBlock(source, file, opening, closing, lines) {
  // The line break in `opening` stops an empty one-line block from matching a later one.
  const start = source.indexOf(`${opening}\n`);
  const end = start < 0 ? -1 : source.indexOf(closing, start + opening.length);
  if (end < 0) throw new UsageError(`Could not find "${opening}" in ${file}, so nothing was created.`);
  return `${source.slice(0, end)}\n${lines.join('\n')}${source.slice(end)}`;
}

function planFiles(command, app) {
  const page = app.tableName(command.name);
  const details = {
    ...command,
    page,
    controller: `${pascal(page)}Controller`,
    one: words(app.snakeCase(command.name)),
    many: words(page),
  };
  const created = { [`src/models/${app.snakeCase(command.name)}.js`]: modelFile(details) };
  const changed = {};
  if (command.modelOnly) return { created, changed, page };

  Object.assign(created, {
    [`src/controllers/${page}_controller.js`]: controllerFile(details),
    [`src/views/${page}/index.html`]: indexView(details),
    [`src/views/${page}/show.html`]: showView(details),
    [`src/views/${page}/form.html`]: formView(details),
  });

  const routesFile = 'src/config/routes.js';
  const navigationFile = 'src/config/navigation.js';
  const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  const routes = read(routesFile);
  const navigation = read(navigationFile);
  if (new RegExp(`['"]${page}(/\\w+)?['"]\\s*:`).test(routes)) throw new UsageError(`${routesFile} already has a page called "${page}".`);

  const line = (key, action) => {
    const call = `(request) => ${details.controller}.${action}(request)`;
    if (!command.roles) return `  '${key}': ${call},`;
    return `  '${key}': { roles: [${command.roles.map((role) => `'${role}'`).join(', ')}], action: ${call} },`;
  };
  const withPages = addToBlock(routes, routesFile, 'const ROUTES = {', '\n};', [
    line(page, 'index'), line(`${page}/show`, 'show'), line(`${page}/new`, 'add'), line(`${page}/edit`, 'edit'),
  ]);
  changed[routesFile] = addToBlock(withPages, routesFile, 'const FORMS = {', '\n};', [line(`${page}/save`, 'save')]);
  changed[navigationFile] = addToBlock(navigation, navigationFile, 'main: [', '\n  ],', [
    `    { page: '${page}', label: '${sentence(details.many)}', icon: 'list' },`,
  ]);
  return { created, changed, page };
}

function main() {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    return;
  }

  const app = loadApp();
  const command = readCommand(args, app);
  const { created, changed, page } = planFiles(command, app);
  const existing = Object.keys(created).find((file) => fs.existsSync(path.join(ROOT, file)));
  if (existing) throw new UsageError(`${existing} already exists, so nothing was created.`);

  Object.entries({ ...created, ...changed }).forEach(([file, content]) => {
    const target = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  });
  execFileSync(process.execPath, [path.join(__dirname, 'generate-erd.js')]);

  console.log(['Created:', ...Object.keys(created).map((file) => `  ${file}`)].join('\n'));
  console.log(['Changed:', ...[...Object.keys(changed), 'docs/erd.md'].map((file) => `  ${file}`)].join('\n'));
  if (!command.modelOnly) {
    console.log(`\nWho can open and save: ${command.roles ? command.roles.join(', ') : 'everyone who can open the app'}`);
    const newRoles = (command.roles || []).filter((role) => !STARTING_ROLES.includes(role));
    if (newRoles.length) console.log(`Make sure the roles tab has: ${newRoles.join(', ')}`);
  }
  console.log(`\nNext: run clasp push, then run setupDatabase in the script editor to create the "${page}" tab.`);
}

try {
  main();
} catch (error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(`${error.message}\n\nRun with --help to see how to use it.`);
  process.exitCode = 1;
}
