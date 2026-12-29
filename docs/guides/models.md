# Models

A model is one file in `src/models/` and one tab in the Sheet. This is the `User` model:

```js
const User = defineModel_('User', {
  columns: {
    email: { type: 'string', required: true, unique: true },
    name: { type: 'string' },
    active: { type: 'boolean', default: true },
  },
  belongsTo: ['Role'],   // adds a required role_id column
});
```

## Add a model

For example, to keep a list of members:

```bash
node scripts/generate-model.js Member name:string email:email:unique joined_on:date
```

This creates the model and its pages: a list with search and sorting, a page to view a member, and a form to add and edit one. It also adds the routes and a menu link, and updates the [database diagram](../erd.md).

Then run `clasp push`, and run `setupDatabase` in the script editor to create the `members` tab.

| Option | What it does |
|---|---|
| `--roles admin,member` | Sets who can open and save the pages. Without it, only admins can. |
| `--roles everyone` | Lets everyone who can open the app use them |
| `--model-only` | Creates the model without pages |

Each column is written as `name:type`, with `:required` or `:unique` after it if you need them. To connect models, use `project:references`. The other model must exist first. Run the script with `--help` to see every type.

The files are yours to change afterwards. The script never replaces an existing file, so to add a column later, edit the model, the controller's `save`, and the views by hand. It doesn't create a delete button.

If you use `requireUser: false`, there are no roles, so use `--roles everyone`.

### Write it by hand

Create `src/models/member.js`, push the code and run `setupDatabase`:

```js
const Member = defineModel_('Member', {
  columns: {
    name: { type: 'string', required: true },
    email: { type: 'string', unique: true },
    joined_on: { type: 'date' },
  },
});
```

`Member.all()`, `Member.create(...)` and the other calls below now work in any controller. To show them in the app, add [pages and forms](pages-and-forms.md).

`User` is only for people who sign in to the app. Use a separate model for people you keep records about, such as members or customers.

## Column types and rules

Column types are `string`, `phone`, `number`, `boolean`, `date` and `datetime`. A `date` is text such as `2026-12-29`, so time zones can't shift it by a day. A `phone` is saved as `+6281234567890`. Column options are `required`, `unique`, `default` and `pattern`, a regular expression that text must match. `choices` and `references` are explained below. For any other rule, add a `validate` function, as in `src/models/user.js`.

After you add or change a model, push the code and run `setupDatabase`.

### A fixed list of choices

```js
size: { type: 'string', required: true, choices: ['small', 'large'] },
```

The Sheet stores the code, and the model refuses anything else. Add each name to `src/config/locales/`, under `choices`, then `size`. In a form, use `options: choicesFor_(Product, 'size')`. In a list, print `choiceLabel_('size', product.size)`.

### Links to other models

`belongsTo: ['Role']` adds a required `role_id` column. For a link that is optional, has its own name, or points to the same model twice, write the column yourself and end its name with `_id`:

```js
const Task = defineModel_('Task', {
  columns: {
    title: { type: 'string', required: true },
    owner_id: { type: 'string', required: true, references: 'Person' },
    helper_id: { type: 'string', references: 'Person' },
  },
});
```

## Read and save records

| Call | Result |
|---|---|
| `User.all()` | Every record |
| `User.find(id)` | One record, or `null` |
| `User.where({ active: true })` | Records that match every value |
| `User.create({ email, role_id })` | Checks and saves a new record |
| `User.createAll([{ email, role_id }, ...])` | Checks all of them, then saves them in one go |
| `User.check({ email, role_id })` | Checks a new record without saving it. Add the current record as the second value to check a change. |
| `User.update(id, { name })` | Checks and changes only those columns |
| `User.updateAll([[id, { name }], ...])` | Changes several records in one go |
| `User.delete(id)` | Removes the row, unless another record still points to it |
| `User.deleteAll([id, ...])` | Removes several rows in one go. They may point to each other |

A page reads each tab only once and remembers it until something is saved there. Calls such as `find` are therefore quick after the first one, but the app still goes through every row, so look records up in an object inside a long loop.

Use `createAll`, `updateAll` and `deleteAll` instead of saving inside a loop. The app then reads the tab once, not once for every record.

If a value is invalid, `create` and `update` save nothing and throw a `ValidationError`. Its `errors` property lists the problem for each column.

### Copies of the tabs

Reading the Sheet is the slowest part of a page, so the app keeps a copy of each tab in Google's script cache for 5 minutes (`src/core/table_copies.js`). Saving in the app replaces the copy at once. Something typed straight into the Sheet can take up to 5 minutes to show, or run `setupDatabase` to see it now. The `users` tab is never copied, so taking away someone's access there works at once. Only this app's own script can read the copies.

### Database diagram

The [database diagram](../erd.md) shows every model and how they connect. After you change a model, update it with [Node.js](https://nodejs.org):

```bash
node scripts/generate-erd.js
```
