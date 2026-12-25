#!/usr/bin/env node
// Sync the editable identity into native launch surfaces before building.
const fs = require('node:fs');
const path = require('node:path');
const brand = require('../src/config/brand.json');
const root = path.resolve(__dirname, '..');
const xml = value =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
function update(file, pattern, replacement) {
  const target = path.join(root, file);
  const source = fs.readFileSync(target, 'utf8');
  if (!pattern.test(source)) throw new Error('Missing brand field in ' + file);
  const next = source.replace(pattern, replacement);
  if (next !== source) fs.writeFileSync(target, next);
}
update(
  'app.json',
  /"displayName": "[^"]*"/,
  () => '"displayName": ' + JSON.stringify(brand.name),
);
update(
  'android/app/src/main/res/values/strings.xml',
  /(<string name="app_name">)[^<]*/,
  (_, prefix) => prefix + xml(brand.name),
);
update(
  'ios/PocketPal/Info.plist',
  /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/,
  (_, prefix) => prefix + xml(brand.name),
);
for (const [id, label] of [
  ['GJd-Yh-RWb', brand.name],
  ['MN2-I3-ftu', brand.publisher],
]) {
  const field = new RegExp('text="[^"]*"(?=[^>]* id="' + id + '")');
  update(
    'ios/PocketPal/LaunchScreen.storyboard',
    field,
    () => 'text="' + xml(label) + '"',
  );
}
