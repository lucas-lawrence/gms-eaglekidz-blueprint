# Instructions for AI coding agents

This is GMS Eaglekidz Blueprint, a web app on Google Apps Script, with a Google Sheet as the database. It was made from the public [appscript-webapp-template](https://github.com/lucas-lawrence/appscript-webapp-template). It is organised like Rails: models, views, controllers and routes. The code runs on Google's servers, so there is no build step, no `package.json` and no npm packages in the app.

Read the guide for the task in [docs/guides/](docs/guides/) before you start: [models](docs/guides/models.md), [pages and forms](docs/guides/pages-and-forms.md), [tables](docs/guides/tables.md), [users and access](docs/guides/users-and-access.md), [languages](docs/guides/languages.md), [countries](docs/guides/countries.md) or [releasing](docs/guides/releasing.md). This file does not repeat them.

Step-by-step instructions for bigger tasks are in `.claude/skills/`: [add a feature](.claude/skills/add-feature/SKILL.md), [add a theme](.claude/skills/add-theme/SKILL.md) and [contribute back to the template](.claude/skills/contribute-back/SKILL.md). Follow them even if your tool doesn't load skills by itself.

## Rules that keep the app safe

1. **End every top-level function with an underscore**, such as `sendReport_`. Browsers can call any other top-level function directly. The only exceptions are `doGet`, `submitForm` and `setupDatabase`, which have their own checks. Don't add another.
2. **Put `roles` on both the page and the form.** Pages are in `ROUTES` and forms are in `FORMS`, both in `src/config/routes.js`. Limiting only the page leaves the form open.
3. **Never change data from a page route.** Opening a link must not save anything. Saving belongs in `FORMS`.
4. **Pick the values you expect** from `request.params`. Never pass the whole object to a model, because anyone can add values to it.
5. **Print values with `<?= ?>`**, which escapes HTML. Use `<?!= ?>` only for the app's own HTML helpers, such as `field_()`, or for `JSON.stringify` of fixed values from the code.
6. **Only models touch the Sheet.** Don't call `SpreadsheetApp` in a controller or view.
7. **Hiding a button is not access control.** The server must refuse the action too.
8. **Don't widen access.** Ask before you change `access`, `executeAs`, `requireUser`, `signIn` or the `@OnlyCurrentDoc` line in `src/main.js`.

## Where things go

| To change | Edit |
|---|---|
| Data and its rules | `src/models/<name>.js`, one model per file and one Sheet tab per model |
| What a page or form does | `src/controllers/<names>_controller.js` |
| What a page looks like | `src/views/<names>/` |
| Pages, forms and who can use them | `src/config/routes.js` |
| Menu links and icons | `src/config/navigation.js`, `src/config/icons.js` |
| One church's settings: country, time zone, name, CG codes | `src/config/church.js`, which Git ignores. New settings also go in `src/config/app.js` and `church.example.js`. |
| Lists for one country | `src/config/countries.js`, `src/config/countries/` |
| Colours, fonts and shapes | `src/views/themes/<theme>.html` |
| Shared styles | `src/views/layouts/components.html` |
| Shared parts, such as fields and tables | `src/views/components/` |

`src/core/` is the framework. Change it only when the task is about the framework itself, not to make one feature work.

## Add a feature

Create a model and its pages with `node scripts/generate-model.js`, then change the files to fit. Run it with `--help` to see how. Don't write those files from nothing.

To add pages by hand, copy the pattern of the Users pages: `src/models/user.js`, `src/controllers/users_controller.js` and `src/views/users/`.

Do only the steps the task needs:

1. Define the model. `id`, `created_at` and `updated_at` are added automatically.
2. Add the controller actions: `index`, `show`, `add`, `edit` and `save`, as needed.
3. Add the views. Use the existing helpers before writing new HTML: `field_()`, `tableTools_()`, `linkMenu_()`, `details_()`, `recordRows_()`, `recordName_()`, `namesById_()`, `optionsFor_()`, `display_()`, `icon_()` and `urlFor_()`.
4. Add the lines in `ROUTES` and `FORMS`, with `roles` where needed.
5. Add a menu link if people need one.
6. Run `node scripts/generate-erd.js` to update the database diagram.
7. Tell the user to run `clasp push`, and then `setupDatabase` in the script editor if a model changed.

## Churches in other countries

Local churches in any country copy this app, so don't build in one country's rules or examples.

- **Setting up a copy for a church?** Ask for its country and time zone first, then follow [Settings for your church](README.md#settings-for-your-church).
- **All churches use the same code.** What differs belongs in `src/config/church.js`, never in a branch or a commit. A new setting needs a default in `src/config/app.js` and a line in `church.example.js`, because older `church.js` files don't have it.
- **Read the country from `APP.country`.** Never write `'singapore'` in a controller or view.
- **Put a country's lists in `src/config/countries/`**, and point to them from `src/config/countries.js`. Everything must still work without one.
- **Test a change to addresses or schools** with `country` set to `'singapore'` and to `'other'`.

## The public demo

The blueprint's `/exec` link is a [public demo](docs/guides/demo.md) that anyone can open.

- **Keep `demo: false`** in `src/config/app.js`. Only `scripts/release-demo.js` switches it on, in a temporary copy. Never use `clasp update-deployment` on the demo's link.
- **A new page that shows accounts, emails or settings** needs `demo: false` in `ROUTES`.
- **Read tabs only through the models**, because that is where the demo leaves out real records.

## Things that are easy to get wrong

- **Files load one after another.** `src/core/` loads before `src/models/`. Code that runs while a file loads must not use anything from a later file. Keep the `(request) =>` wrapper in `routes.js` for this reason.
- **All `.js` files share one global scope.** There is no `import`, `export` or `require`. Two files can't declare the same top-level name.
- **A `date` is text**, such as `2026-12-29`. A `datetime` is a JavaScript `Date`. Use `display_()` to show either one.
- **Find records by `id`, never by row number.** Ids are random UUIDs.
- **Calls to Google's services are slow**, even small ones. Wrap an answer that stays the same during a request in `once_()`, and don't render a template for every row.
- **Reading a model reads its whole tab**, once per request. Don't call `find` or `where` inside a loop. Read once with `all()` and look records up in an object, as `UsersController.index` does with `namesById_()`.
- **Use `withLock_()`** when a change reads something first and then writes based on it. Single `create`, `update` and `delete` calls already lock.
- **Validation messages follow the field's label**, so write "is required", not "Email is required".
- **After saving, return a message and links.** Browsers can block a page change that doesn't come straight from a click.
- **`c` and `sid` are reserved** by Apps Script and can't be used as URL parameters. The app itself uses `lang`.

## Style

- Use the theme's variables in CSS. Never write a fixed colour or font outside `src/views/themes/`.
- Every page must work in light mode, in dark mode and at phone width.
- Split a form with more than about 8 fields into cards. See "Long forms" in the [pages and forms guide](docs/guides/pages-and-forms.md).
- Every control needs a label, a visible focus outline and keyboard support.
- When you add a shared component, add it to `src/views/styleguide/index.html` and to the matching guide.
- In `<script>` blocks inside views, write comments as `/* */`.
- Never write interface text in a page. Add it to every file in `src/config/locales/` and print it with `t_()`.
- Use plain English in the interface and comments. Comment on why, not what.
- Don't add a library or an outside script without asking.

## Check your work

There is no automated test suite. Before you say a change is done:

```bash
node --check src/path/to/changed-file.js   # finds syntax errors, one .js file at a time
node scripts/generate-erd.js --check       # fails if the diagram is out of date
node scripts/check-text.js                 # finds text that is missing in a language
node scripts/check-theme.js                # finds colours that are hard to read, if you changed a theme
git diff --check                           # finds stray spaces
```

These checks don't run the app. It only runs fully on Google, so say what you tested and what the user still needs to try there.

## Ask first

- **`clasp push`** replaces all the code in the online project. Run it only when the user asks.
- **Releases** change what every user sees. Don't create or update a deployment unless the user asks.
- **Commits and pushes** need the user's request. When you commit, keep work that other apps could reuse, such as a new field type or a fix in `src/core/`, in its own commit. It is then easy to bring back to the template.
- **Data in the Sheet** is real. Don't delete or rename tabs, columns or rows to make code work.

Never commit `.clasp.json`, `src/config/church.js`, login files, or real names, emails or company data. This repository and the template are public, so use made-up examples such as `kim@example.com`.
