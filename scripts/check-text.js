#!/usr/bin/env node
/**
 * Checks that every language has the same text as English, and that all text
 * used in the code exists.
 *
 *   node scripts/check-text.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadApp } = require('./lib/load-app');

const SRC = path.join(__dirname, '..', 'src');
const listFiles = (folder) => fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(folder, entry.name);
  return entry.isDirectory() ? listFiles(file) : [file];
});

/** This church's own settings. Only its copy of the app has them, so GitHub checks without. */
function churchSettings() {
  const file = path.join(SRC, 'config', 'church.js');
  return fs.existsSync(file) ? [file] : [];
}

function loadLanguages() {
  const context = vm.createContext({});
  const files = [path.join(SRC, 'config', 'languages.js'), path.join(SRC, 'config', 'app.js'), ...churchSettings(), ...listFiles(path.join(SRC, 'config', 'locales'))];
  files.forEach((file) => vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file }));
  return vm.runInContext(`({
    chosen: APP.languages,
    text: Object.fromEntries(Object.entries(LANGUAGES).map(([code, language]) => [code, language.text()])),
  })`, context);
}

/** { users: { title: 'Users' } } -> { 'users.title': 'Users' } */
function flatten(text, prefix = '') {
  return Object.entries(text).reduce((all, [key, value]) => {
    const name = prefix + key;
    const isGroup = value && typeof value === 'object' && !Array.isArray(value);
    return { ...all, ...(isGroup ? flatten(value, `${name}.`) : { [name]: value }) };
  }, {});
}

const placeholders = (value) => Array.from(String(value).matchAll(/\{(\w+)\}/g), ([, name]) => name).sort().join(', ');
const problems = [];
const { chosen, text } = loadLanguages();
const english = flatten(text.en);

if (!chosen.length) problems.push('languages in src/config/church.js needs at least one language');
chosen.filter((code) => !text[code]).forEach((code) => problems.push(`APP.languages has "${code}", which is not in src/config/languages.js`));

Object.entries(text).forEach(([code, groups]) => {
  const own = flatten(groups);
  Object.entries(english).forEach(([key, value]) => {
    const translated = own[key];
    if (translated === undefined) problems.push(`${code}: ${key} is missing`);
    else if (Array.isArray(value) !== Array.isArray(translated)) problems.push(`${code}: ${key} must be ${Array.isArray(value) ? 'a list' : 'text'}`);
    else if (Array.isArray(value) && value.length !== translated.length) problems.push(`${code}: ${key} needs ${value.length} items`);
    else if ([].concat(translated).some((item) => !String(item).trim())) problems.push(`${code}: ${key} is empty`);
    else if (placeholders(value) !== placeholders(translated)) problems.push(`${code}: ${key} must use {${placeholders(value) || 'nothing'}}`);
  });
  Object.keys(own).filter((key) => !(key in english)).forEach((key) => problems.push(`${code}: ${key} is not in English`));
});

// Every fixed choice in a model needs a name.
loadApp().models.forEach((model) => Object.entries(model.columns).forEach(([column, { choices = [] }]) => {
  choices.map((value) => `choices.${column}.${value}`).filter((key) => !(key in english))
    .forEach((key) => problems.push(`${model.name} uses ${key}, which has no text`));
}));

listFiles(SRC).filter((file) => /\.(js|html)$/.test(file) && !file.includes(`${path.sep}locales${path.sep}`)).forEach((file) => {
  // Example code in comments may use text that does not exist.
  const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const used = [
    ...Array.from(code.matchAll(/\bt_\('([a-zA-Z_]+(?:\.[a-zA-Z_]+)+)'/g), ([, key]) => key),
    ...Array.from(code.matchAll(/\bt_\([^()?]*\? '([\w.]+)' : '([\w.]+)'/g), ([, first, second]) => [first, second]).flat(),
    ...Array.from(code.matchAll(/\blabel: '((?:menu)\.\w+)'/g), ([, key]) => key),
  ];
  const groups = Array.from(code.matchAll(/\btextJson_\('(\w+)'\)/g), ([, group]) => group);
  used.filter((key) => !(key in english)).forEach((key) => problems.push(`${path.relative(SRC, file)} uses ${key}, which has no text`));
  groups.filter((group) => !text.en[group]).forEach((group) => problems.push(`${path.relative(SRC, file)} uses the group ${group}, which has no text`));
});

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${Object.keys(text).join(', ')}: all ${Object.keys(english).length} texts are there.`);
