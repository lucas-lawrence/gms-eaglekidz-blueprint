#!/usr/bin/env node
/**
 * Updates the public demo, which is the link in README.md.
 *
 *   node scripts/release-demo.js "What changed"
 *
 * The demo is a copy of this code with two changes: APP.demo is on, and anyone can
 * open it without a Google account. Both are made in a temporary folder, so they
 * can't be committed or reach a church's own app by mistake.
 *
 * Google can only release the code that is online, so this uploads the demo, updates
 * its link, and then uploads the normal app again. The test link that ends in /dev
 * shows the demo for those few seconds.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const read = (...names) => fs.readFileSync(path.join(...names), 'utf8');
const clasp = (folder, ...options) => execFileSync('clasp', options, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const upload = (folder) => clasp(folder, 'push', '--force');

function replaceOnce(file, from, to) {
  const text = read(file);
  if (text.split(from).length !== 2) throw new Error(`${path.basename(file)} should have "${from}" exactly once.`);
  fs.writeFileSync(file, text.replace(from, to));
}

const [description] = process.argv.slice(2);
if (!description || description.startsWith('-')) stop('Say what changed: node scripts/release-demo.js "What changed"');
if (!fs.existsSync(path.join(ROOT, '.clasp.json'))) stop('.clasp.json is missing. See "Set up your own copy" in README.md.');

const [, deployment] = read(ROOT, 'README.md').match(/script\.google\.com\/macros\/s\/([\w-]+)\/exec/) || [];
if (!deployment) stop('README.md has no link to the demo.');
// Stops a church's own copy, which has the same README, from opening its app to everyone.
if (!clasp(ROOT, 'list-deployments').includes(deployment)) {
  stop('The demo in README.md does not belong to the script in .clasp.json, so nothing was changed.');
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
let isUploaded = false;
try {
  fs.cpSync(path.join(ROOT, 'src'), path.join(folder, 'src'), { recursive: true });
  replaceOnce(path.join(folder, 'src', 'config', 'app.js'), 'demo: false,', 'demo: true,');
  replaceOnce(path.join(folder, 'src', 'appsscript.json'), '"access": "ANYONE"', '"access": "ANYONE_ANONYMOUS"');
  const { scriptId } = JSON.parse(read(ROOT, '.clasp.json'));
  fs.writeFileSync(path.join(folder, '.clasp.json'), JSON.stringify({ scriptId, rootDir: 'src' }));

  console.log('Uploading the demo...');
  isUploaded = true;
  upload(folder);
  console.log(clasp(folder, 'update-deployment', deployment, '--description', description).trim());
} catch (error) {
  console.error(`The demo was not updated: ${error.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
  if (isUploaded) {
    try {
      console.log('Uploading the normal app again...');
      upload(ROOT);
      console.log('Done. The normal app is back on the test link.');
    } catch (error) {
      console.error('The normal app is NOT back online. Run `clasp push` until it works, or the test link keeps showing the demo.');
      process.exitCode = 1;
    }
  }
}
