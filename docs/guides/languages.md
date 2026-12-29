# Languages

People choose a language under their avatar, or on the sign-in page. The app remembers the choice for each person.

## Choose which languages to offer

Set `languages` in `src/config/church.js`:

```js
languages: ['en', 'id'],   // the first is used until someone chooses
languages: ['id'],         // only one, so the choice is hidden
```

## Write text

Don't write text straight into a page. Add it to `src/config/locales/en.js` and to every other file in that folder, then print it with `t_()`:

```html
<h1><?= t_('users.title') ?></h1>
<p><?= t_('accounts.switchTo', { email }) ?></p>
```

- Words in `{braces}` are filled in. Every language must use the same ones, in any order.
- Use whole sentences. Don't join pieces, because word order differs between languages.
- Text in `problems` follows a field's label, as in "Email is required".
- A column's name comes from `columns`, such as `columns.created_at`.
- In a `<script>` inside a view, load a group with `const TEXT = <?!= textJson_('tables') ?>;` and fill in words with `fillText(TEXT.count, { shown, total })`.
- Menu labels in `src/config/navigation.js` are keys, such as `menu.users`.
- The model generator writes English text into its pages. Move it to the language files afterwards.

Records, such as names and notes, are never translated. For a fixed list, such as positions, store a code in the Sheet and add its name to the language files, as `roles` does.

## Add a language

For example, Chinese:

1. Copy `src/config/locales/en.js` to `src/config/locales/zh.js`, rename `TEXT_EN` to `TEXT_ZH` and translate the text. Keep the keys and the `{words}`.
2. Add it to `src/config/languages.js`: `zh: { name: '中文', text: () => TEXT_ZH },`
3. Add `'zh'` to `languages` in `src/config/app.js` and `church.example.js`. Each church chooses in its own `src/config/church.js`.
4. Run `node scripts/check-text.js`, which lists anything missing.
5. Ask someone who speaks the language to read every page.

## Good to know

- Missing text appears in English.
- The style guide page and the messages for developers are only in English.
- `lang` is reserved in links and forms, so don't use it as a column name.
