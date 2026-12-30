# Pages and forms

To create a model with a list, a view page and a form in one go, use the [generator](models.md#add-a-model). This guide is for writing or changing them by hand.

## Add a page

1. Add an action to a controller in `src/controllers/`. It returns `render_('products/index', { title: 'Products' })`.
2. Create the view, here `src/views/products/index.html`. Print values with `<?= value ?>`, which escapes HTML.
3. Add a line to `src/config/routes.js`: `'products': (request) => ProductsController.index(request),`
4. To show it in the menu, add it to `src/config/navigation.js`. People only see links to pages their role can open.
5. Open the app's URL with `?page=products` at the end. In views, build links with `urlFor_('products')`.

End helper function names with an underscore, as in `render_`. Anyone who can open the app can call any other top-level function from their browser. Also avoid `c` and `sid` as URL parameter names, because Apps Script reserves them.

## Save a form

The Users pages are a complete example. A form needs three parts:

1. **The view.** Name the form in `data-form`, and use the model's column names for the fields.

   ```html
   <form class="card form" data-form="tasks/save">
     <div class="form-grid">
       <?!= field_({ name: 'title', label: 'Title', required: true }) ?>
     </div>
     <div class="row"><button class="button primary" type="submit">Save</button></div>
   </form>
   ```

2. **A line in `FORMS`** in `src/config/routes.js`. Add `roles` here too, because limiting only the page does not protect the form.

   ```js
   'tasks/save': { roles: ['admin'], action: (request) => TasksController.save(request) },
   ```

3. **The controller action.** Pick the values you expect from `request.params`, save them, and return a message.

   ```js
   save(request) {
     const { title } = request.params;
     Task.create({ title });
     return { message: 'Task added.', links: [{ label: 'Back to tasks', url: urlFor_('tasks') }] };
   },
   ```

If the model refuses a value, the form shows the problem under that field and keeps what was typed. Every save checks the user and their role again on the server.

## Dropdown that opens a page

To ask a question before showing a form, such as the type of person to add, link to each answer with `<nav class="choices">` and one `<a class="card">` for each. See `src/views/people/choose_type.html`.

For a filter in the address, such as the leader and CG on the home page, use `linkMenu_()`. It looks like a form dropdown but is made of real links, because browsers can block a page change that isn't a click on one:

```html
<div class="link-menus">
  <?!= linkMenu_({ label: 'Team', options: [{ label: 'All teams', url: urlFor_('tasks'), isCurrent: true }] }) ?>
</div>
```

## Form fields

Print fields with `field_()` so every form looks and behaves the same:

```html
<div class="card form">
  <div class="form-grid">
    <?!= field_({ name: 'title', label: 'Title', required: true }) ?>
    <?!= field_({ name: 'due', label: 'Due date', type: 'date' }) ?>
  </div>
</div>
```

| Option | Use |
|---|---|
| `type` | `text` (default), `email`, `phone`, `number`, `textarea`, `select`, `toggle`, `date` or `datetime` |
| `value` | The current value. You can pass a value from a `date` or `datetime` column as it is. |
| `options` | Choices for a `select`: `[{ value: 'a', label: 'Option A' }]` |
| `suggestions` | For `text`: a list to pick from while typing, such as `['North', 'South']`. Other text is still allowed. The list has the theme's style. |
| `hint`, `error` | Text shown under the field |
| `required` | Fields that are not required are marked "Optional" |
| `wide` | Uses the full width of the form |

In the calendar, click `December 2026` to choose a month, then `2026` to choose a year. Today has a ring around it. Dropdowns and the calendar also work with the keyboard.

### Long forms

Split a form with more than about 8 fields into cards, one for each subject, such as "Personal details" and "Address". Keep one Save button. Put `class="form-sections"` on the form, and one `<section class="card form">` with a heading and its own `form-grid` for each part. The buttons go after the last card. See `src/views/people/form.html`.

### Phone numbers

A `phone` field needs the country code. The `+` is always in the box. People type the rest, such as `62 812 3456 7890`, and the flag appears in front.

- Use it with a `phone` column. The model then refuses numbers that can't exist in that country, even if they don't come from the form.
- Every number is saved in one format, `+6281234567890`. Spaces, dashes and an extra 0, as in `+62 0812`, are removed. A number typed straight into the Sheet is read the same way.
- Print a saved number with `display_('phone', value)`, which adds the flag and spaces. Windows shows the country's letters instead of a flag.
- It checks the number's format, not whether someone uses it or has WhatsApp.
- The rules for each country are in `src/core/phone_countries.js`. Update them about once a year with `node scripts/update-phone-countries.js`.

## Show a record

`details_()` shows one record of any model, with a readable label and value for each column:

```html
<?!= details_(recordRows_(Task, task)) ?>
```

Dates are written as `29 Dec 2026`, and a column such as `role_id` shows the role's name. If that model has its own page, named like `roles/show`, the name links to it. For the whole pattern, see `show` in `src/controllers/users_controller.js` and `src/views/users/show.html`.

To leave columns out, pass your own rows: `details_([{ label: 'Title', value: task.title }])`.
