---
name: add-theme
description: Design and add a theme for this app from a description, brand colours or a screenshot. Use when someone wants a new look, their own colours or fonts, or to change how the whole app looks.
---

# Add a theme

A theme is one file of variables. [Contributing](../../../CONTRIBUTING.md#add-a-theme) has the steps and the rules for a theme to be accepted.

## 1. Agree on the look

Ask for whatever is missing: a description, colours or a screenshot, and a name for the theme. Ask whether it is for everyone or for one company.

**A company theme must not go into the public template.** Check `git remote -v`. If this is the public template, stop and explain that company colours, fonts and logos belong in the private repository of their own app.

Say in one or two sentences what the idea is, such as "flat and square, like printed forms", and get a yes.

## 2. Write it

1. Copy `src/views/themes/floating-pill.html` to `src/views/themes/<name>.html`. Use small letters and hyphens in the name.
2. Change the values and keep every variable name. Write colours as `light-dark(#rrggbb, #rrggbb)`. Choose the dark colours on purpose, instead of only inverting the light ones.
3. Update the comment at the top to describe the look.

Don't edit the shared styles to make one theme work. If the variables can't do something, say so and ask first, because a new variable needs a value in every theme.

## 3. Check it

```bash
node scripts/check-theme.js <name>
```

Fix every problem it lists. It checks colours, not the overall look, so someone still has to look at the pages.

## 4. See it

1. Set `theme` in `src/config/app.js` to the new name.
2. Ask the person to run `clasp push` and open the style guide page on the test link (`/dev`), in light mode, in dark mode and on a phone. Run `clasp push` yourself only if they ask.
3. Adjust it until they are happy.

## 5. Add it to the gallery

Skip this for a theme that stays in a private app.

1. Ask the person for a screenshot of the style guide in each mode, or take them if you can. Save them as `docs/themes/<name>-light.png` and `docs/themes/<name>-dark.png`. They must not show real names or emails.
2. Add the theme to `docs/themes/README.md`, with the same headings as the others.
3. Set `theme` back to `floating-pill`.
