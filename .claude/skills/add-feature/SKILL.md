---
name: add-feature
description: Plan and build a feature in this Apps Script app, such as tracking members, requests or stock. Use when someone wants the app to store something new or needs new pages, forms or rules, even if they only describe it in everyday words.
---

# Add a feature

Turn what the person wants into a model, pages and rules. Follow [AGENTS.md](../../../AGENTS.md) throughout.

## 1. Find out what is needed

Look at `src/models/`, `docs/erd.md` and `src/config/routes.js` first, so you don't ask about things that already exist.

Then ask only what you can't work out, in one short message and in everyday words:

- **What to keep:** what does one entry look like? Ask for a real example with made-up names.
- **Who can use it:** who can see it, and who can change it?
- **Rules:** what must be filled in, what can't repeat, and what should be refused?
- **Links:** does it belong to something already in the app?

If they already gave the answers, don't ask again.

## 2. Agree on the plan

Show a short table of columns (name, type, required or not), who can open and save the pages, and what is not included. Suggest sensible choices instead of listing options.

Point out these cases if they apply:

- People who sign in are `User`. People you only keep records about, such as members or customers, need their own model.
- The Sheet is private, but the app shows what its pages show. Limit pages and forms for data that some people must not see, on the server and not only by hiding links. See [Users and access](../../../docs/guides/users-and-access.md).

Wait for a yes before you create files.

## 3. Build it

1. Run the generator. Create models that others point to first.

   ```bash
   node scripts/generate-model.js Member name:string email:email:unique joined_on:date --roles admin
   ```

   [Models](../../../docs/guides/models.md) explains the types and options. If only a model is needed, add `--model-only`.
2. Change the generated files to fit the plan. The generator gives the same roles to every page and to the form, so edit `src/config/routes.js` if some people may look but not change.
   - Rules for the data go in the model's `validate`. See `src/models/user.js`.
   - Pages and forms: [Pages and forms](../../../docs/guides/pages-and-forms.md).
   - Search, filters, status labels and faded rows: [Tables](../../../docs/guides/tables.md).
3. If some people can open a page but not save, hide the Add and Edit buttons from them as well. The limit in `FORMS` is what protects the data.

If it only needs a change to something that exists, skip the generator and edit those files.

## 4. Check it

Run the checks in [AGENTS.md](../../../AGENTS.md#check-your-work). Then read your changes once more and confirm that every new page and form has the roles you agreed on.

## 5. Hand it over

Tell the person, briefly:

- what was added and who can use it
- what you checked, and that it has not run on Google yet
- the next steps: `clasp push`, run `setupDatabase` in the script editor, add any new role to the `roles` tab, then what to try in the app

Run `clasp push`, commit or push to Git only if they ask.
