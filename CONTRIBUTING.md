# Contributing

Bug fixes, new themes and improvements are welcome. For a large change, open an issue first so we can agree on the approach.

## Bring a change back from your app

An app made with **Use this template** has its own history, so you can't open a pull request from it. Make the change again in a separate copy of the template.

If you use Claude Code, type `/contribute-back` in your app, followed by what you want to share. Without a description, it suggests what might be useful. It shows you everything before anything is made public. If your app was made before this skill existed, copy the `.claude/skills/contribute-back/` folder into it first.

To do it yourself:

1. [Fork this repository](https://github.com/lucas-lawrence/appscript-webapp-template/fork) and clone your fork into its own folder, outside your app.
2. Create a branch: `git switch -c describe-your-change`.
3. Make only the reusable change there. Don't copy whole files from your app, because the template may have newer changes in them.
4. Replace your app's names, text and data with general examples.
5. Read the full change with `git diff`, and check that `git config user.email` is an address you are happy to make public. GitHub can give you a [noreply address](https://github.com/settings/emails).
6. Test it, then commit, push to your fork and open a pull request.

| Good to share | Keep in your app |
|---|---|
| Fixes in `src/core/` | Your own models and pages |
| Better fields, tables and styles | Company themes, logos and names |
| New script options and clearer guides | Your roles, menu and settings |

If you're not sure, ask: would a stranger building a different app want this?

> **Never add this repository as a remote of your app and push to it.** That could publish your app's whole history.

It helps to commit reusable work separately while you build your app. "Add file upload field" is easy to bring back. A commit that also changes your own pages has to be untangled first.

## Add a theme

A theme is one file of colours, fonts and shapes. The layout and components are shared, so a theme never needs to change them.

1. Copy `src/views/themes/floating-pill.html` to `src/views/themes/<your-theme>.html`.
2. Change the values, but keep every variable name. Colours are written as `light-dark(light value, dark value)`. Update the comment at the top to describe the look. Then run `node scripts/check-theme.js <your-theme>`, which finds missing variables and colours that are hard to read.
3. Set `theme: '<your-theme>'` in `src/config/app.js` and run `clasp push`.
4. Open the test link, which ends in `/dev`, with `?page=styleguide` after it. It shows every component.
5. Take a screenshot of the style guide in light mode and in dark mode, using the switch in the header. Save them as `docs/themes/<your-theme>-light.png` and `docs/themes/<your-theme>-dark.png`. Hide or replace any real names and emails.
6. Add your theme to the [theme gallery](docs/themes/README.md), using the same headings as the others.
7. Set `theme` back to `'floating-pill'` and open a pull request.

A theme is ready to merge when:

- Every colour has a light and a dark value.
- Text has a contrast ratio of at least 4.5:1 against its background, and field borders and focus outlines have at least 3:1. `scripts/check-theme.js` checks this for you.
- It works at phone width.
- It works without downloads. If you add a web font, list system fonts after it.
- It contains no company names, logos or fonts you don't have the right to share.

If a theme needs something the variables can't do, add a variable to `src/views/layouts/components.html` and give it a value in every theme.

## Change the code

- Follow the [conventions in the README](README.md#conventions). In particular, end helper function names with an underscore, so browsers can't call them.
- Print values in views with `<?= ?>`, which escapes HTML. Use `<?!= ?>` only for HTML the app generated itself.
- Test your change in your own Sheet and script. Say in the pull request what you tested.
- If you use an AI coding agent, have it read [AGENTS.md](AGENTS.md) first. Check its work yourself before you open a pull request.
- Never commit `.clasp.json`, login files or real people's data.
- GitHub checks every pull request for syntax errors, an outdated database diagram, colours that are hard to read and private files. It can't tell whether the app works or whether a name is private, so check those yourself.
