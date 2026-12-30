# Demo

The link at the top of the [README](../../README.md) opens a public demo. Anyone can use it to see how the app looks before they set up their own church.

| | In the demo |
|---|---|
| Sign-in | None. No Google account is needed. |
| What people see | What an admin sees, but only the example records. |
| Forms | They open, but every one is refused by the server, so nothing is saved. |
| Users, Example data, sign-in and style guide pages | They don't exist: "Page not found". |
| Language | People can switch it. The choice isn't remembered. |

**Real records never show, even if they are in the same Sheet.** Only records added with **Users → Example data** are shown. Links from them to real records are left empty. Without example data, the demo is empty.

> **Don't type real details into an example record.** A name, phone number or note that you change there is public in the demo.

## Update the demo

`/exec` links stay on a fixed version, so the demo only changes when you run this in the blueprint's own folder:

```bash
node scripts/release-demo.js "What changed"
```

**If a model has a new column or tab since the last demo, first run `clasp push` and then `setupDatabase` in the script editor.** Otherwise the demo says "Setup needed". Open the demo afterwards to check it.

The script uploads a copy of the code with the demo switched on, updates the link in the README, and uploads the normal app again. The test link that ends in `/dev` shows the demo for those few seconds, so don't save anything there meanwhile.

Don't use `clasp update-deployment` for this link. That would release the normal app, with its sign-in page.

In a church's own folder, the script stops without changing anything, because the demo doesn't belong to that church's script.

If the dashboard looks different now, also replace the two pictures in `docs/demo/`. Take them from the demo, never from a church's own app.

## Keep it safe

- `demo` in `src/config/app.js` stays `false`, and `access` in `src/appsscript.json` stays `ANYONE`. The script changes both only in its temporary copy.
- A new page about accounts, emails or settings needs `demo: false` in `src/config/routes.js`.
- A new model is hidden in the demo until its records are examples, or until it requires a link to one. See `demoRows_` in `src/core/demo.js`.
