#!/usr/bin/env node
/**
 * Updates the school names the app suggests in Singapore, in
 * src/config/countries/singapore_schools.js.
 *
 *   node scripts/update-singapore-schools.js
 *
 * Schools open, close and merge, so run it about once a year. It needs the
 * internet but no packages. Schools already saved in the app don't change.
 * International schools are in singapore_international_schools.js, edited by hand.
 */
const fs = require('fs');
const path = require('path');

const API = 'https://data.gov.sg/api/action/datastore_search';
const OUTPUT = path.join(__dirname, '..', 'src', 'config', 'countries', 'singapore_schools.js');
// Only the names are downloaded. The sources also have staff names and contact details.
const SOURCES = [
  { id: 'd_688b934f82c1059ed0a6993d2a829089', column: 'school_name', atLeast: 250 },
  { id: 'd_696c994c50745b079b3684f0e90ffc53', column: 'centre_name', atLeast: 1000 },
];
const CAPITALS = ['CHIJ', 'NUS', 'PCF', 'MOE', 'CCK', 'AMK', 'MMI', 'MLC', 'CDLC', 'RH', 'JW', 'II', 'CC'];
const SMALL_WORDS = ['and', 'at', 'by', 'of', 'the'];

const key = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Whether a name is written in capitals, apart from a few letters such as "Blk". */
const isCapitals = (name) => (name.match(/\p{Lu}/gu) || []).length > 0.7 * (name.match(/\p{L}/gu) || []).length;

/** "ST. HILDA'S PRIMARY SCHOOL" -> "St. Hilda's Primary School". Leaves names that already have small letters. */
function tidyName(text) {
  const name = text
    // Company endings, and licence codes such as "(CC)" for child care.
    .replace(/\(?\b(pte|private)\b[.\s]*\b(ltd|limited)\b[.,]*\)?/gi, ' ')
    .replace(/[\s,]+(ltd|limited|llp)\.?\s*$/i, '')
    .replace(/\s*\((CC|DS|EY|KN)\)\s*$/i, '')
    .replace(/\s*@\s*/g, ' @ ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ').trim();
  if (!isCapitals(name)) return name;
  return name.split(' ').map((word, index) => {
    if (CAPITALS.includes(word.replace(/[()]/g, '')) || /^\d+[A-Z]$/.test(word)) return word;
    const lower = word.toLowerCase();
    return index && SMALL_WORDS.includes(lower) ? lower : lower.replace(/(^|[-(@&.])\p{L}/gu, (start) => start.toUpperCase());
  }).join(' ');
}

async function download({ id, column, atLeast }) {
  const response = await fetch(`${API}?resource_id=${id}&fields=${column}&limit=10000`);
  if (response.status === 429) throw new Error('data.gov.sg is busy. Try again in a minute.');
  if (!response.ok) throw new Error(`Could not download the schools: ${response.status}`);
  const { result } = await response.json();
  if (result.records.length < atLeast || result.records.length !== result.total) throw new Error('The download looks incomplete.');
  return result.records.map((record) => record[column]);
}

async function main() {
  const names = new Map();
  for (const source of SOURCES) {
    // Names that already have small letters come first, because they are the better spelling.
    (await download(source)).sort((a, b) => isCapitals(a) - isCapitals(b)).map(tidyName).forEach((name) => {
      if (key(name) && key(name) !== 'na' && !names.has(key(name))) names.set(key(name), name);
    });
  }

  const lines = Array.from(names.values()).sort((a, b) => a.localeCompare(b, 'en')).map((name) => `  ${JSON.stringify(name)},`);
  fs.writeFileSync(OUTPUT, `/**
 * Made by scripts/update-singapore-schools.js. Do not edit by hand.
 *
 * Preschools, kindergartens, primary schools, secondary schools and junior
 * colleges. The names come from "General information of schools" by the Ministry
 * of Education and "Listing of Centres" by the Early Childhood Development
 * Agency, on data.gov.sg under the Singapore Open Data Licence.
 */
const SINGAPORE_SCHOOLS_ = [
${lines.join('\n')}
];
`);
  console.log(`Wrote ${lines.length} schools.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
