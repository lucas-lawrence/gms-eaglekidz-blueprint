#!/usr/bin/env node
/**
 * Updates the phone number rules for every country in src/core/phone_countries.js.
 *
 *   node scripts/update-phone-countries.js
 *
 * Countries change their numbers now and then, so run it about once a year, or
 * when the app refuses a number that works. It needs the internet but no packages.
 */
const fs = require('fs');
const path = require('path');

const SOURCE = 'https://unpkg.com/libphonenumber-js@1/metadata.max.json';
const OUTPUT = path.join(__dirname, '..', 'src', 'core', 'phone_countries.js');
// Where the source keeps each kind of rule.
const GENERAL = 2;
const TYPES = 11;
const LANDLINE = 0;
const MOBILE = 1;

async function main() {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`Could not download the rules: ${response.status}`);
  const [, version] = response.url.match(/@([\d.]+)\//) || [];
  const { version: format, country_calling_codes: codes, countries } = await response.json();
  if (format !== 4) throw new Error(`The rules are in a new format (${format}), so this script needs a change.`);

  const lines = Object.entries(codes).map(([code, names]) => {
    const rules = names.map((name) => {
      const types = countries[name][TYPES] || [];
      const patterns = [types[MOBILE], types[LANDLINE]].map((type) => type && type[0]).filter(Boolean);
      const pattern = patterns.join('|') || countries[name][GENERAL];
      new RegExp(pattern); // Stops here if a rule can't be read.
      return `${name}: ${JSON.stringify(pattern)}`;
    });
    return `  ${code}: { ${rules.join(', ')} },`;
  });
  if (lines.length < 200) throw new Error('The download looks incomplete.');

  fs.writeFileSync(OUTPUT, `/**
 * Made by scripts/update-phone-countries.js. Do not edit by hand.
 *
 * Mobile and landline numbers by country code, then by country. The first
 * country is the main one for its code. The rules come from Google's
 * libphonenumber (Apache License 2.0), through libphonenumber-js ${version || ''} (MIT).
 */
const PHONE_COUNTRIES_ = {
${lines.join('\n')}
};
`);
  console.log(`Wrote ${lines.length} country codes.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
