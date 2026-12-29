#!/usr/bin/env node
/**
 * Checks that a theme has every variable and that its colours are easy to read.
 *
 *   node scripts/check-theme.js               checks every theme
 *   node scripts/check-theme.js floating-pill checks one
 *
 * Text needs a contrast of at least 4.5:1 with its background. Field borders,
 * focus outlines and switches need at least 3:1.
 */
const fs = require('fs');
const path = require('path');

const FOLDER = path.join(__dirname, '..', 'src', 'views', 'themes');
const REFERENCE = 'floating-pill';

/* [colour, backgrounds it appears on, lowest contrast] */
const PAIRS = [
  ['--text', ['--page', '--surface', '--surface-hover', '--field', '--neutral-surface'], 4.5],
  ['--text-muted', ['--page', '--surface', '--surface-hover', '--field', '--neutral-surface'], 4.5],
  ['--on-accent', ['--accent'], 4.5],
  ['--on-avatar', ['--avatar'], 4.5],
  ['--success', ['--success-surface'], 4.5],
  ['--danger', ['--danger-surface', '--surface'], 4.5],
  ['--field-border', ['--surface', '--field'], 3],
  ['--focus', ['--page', '--surface'], 3],
  ['--accent', ['--surface'], 3],
];

function readVariables(name) {
  const css = fs.readFileSync(path.join(FOLDER, `${name}.html`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return Object.fromEntries(Array.from(css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g), ([, key, value]) => [key, value.trim()]));
}

/** Returns [light, dark], or null if the value is not written with hex colours. */
function readColours(value) {
  const match = /^light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i.exec(value);
  return match ? [match[1], match[2]] : null;
}

function brightness(hex) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const part = parseInt(hex.slice(start, start + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first, second) {
  const [darker, lighter] = [brightness(first), brightness(second)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

function checkTheme(name) {
  const variables = readVariables(name);
  const problems = Object.keys(readVariables(REFERENCE))
    .filter((key) => !variables[key])
    .map((key) => `${key} is missing`);

  const used = new Set(PAIRS.flatMap(([colour, backgrounds]) => [colour, ...backgrounds]));
  used.forEach((key) => {
    if (variables[key] && !readColours(variables[key])) {
      problems.push(`${key} can't be checked. Write it as light-dark(#rrggbb, #rrggbb)`);
    }
  });

  PAIRS.forEach(([colour, backgrounds, lowest]) => backgrounds.forEach((background) => {
    const front = readColours(variables[colour] || '');
    const back = readColours(variables[background] || '');
    if (!front || !back) return;
    ['light', 'dark'].forEach((mode, index) => {
      const ratio = contrast(front[index], back[index]);
      if (ratio < lowest) problems.push(`${colour} on ${background} is ${ratio.toFixed(2)}:1 in ${mode} mode. It needs ${lowest}:1`);
    });
  }));
  return problems;
}

const themes = fs.readdirSync(FOLDER).filter((file) => file.endsWith('.html')).map((file) => file.slice(0, -5));
const wanted = process.argv[2];
if (wanted && !themes.includes(wanted)) {
  console.error(`There is no theme called "${wanted}". Themes: ${themes.join(', ')}`);
  process.exit(1);
}
(wanted ? [wanted] : themes).forEach((name) => {
  const problems = checkTheme(name);
  if (problems.length) process.exitCode = 1;
  console.log(problems.length ? `${name}:\n${problems.map((problem) => `  ${problem}`).join('\n')}` : `${name}: every variable is set and every colour is easy to read.`);
});
