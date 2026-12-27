#!/usr/bin/env node
// Turns docs/privacy-policy.md and docs/terms.md into the text the app shows.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const OUT = path.join(root, 'src/assets/licenses/legal.json');
const clean = text =>
  text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\*\*|`/g, '')
    .trim();

const blocks = file => {
  const out = [];
  for (const line of fs
    .readFileSync(path.join(root, 'docs', file), 'utf8')
    .split('\n')) {
    if (!line.trim() || line.startsWith('# ') || /^\|[\s:|-]+\|$/.test(line)) {
      continue;
    }
    if (line.startsWith('## ')) {
      out.push({heading: true, text: clean(line.slice(3))});
    } else if (line.startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(clean);
      if (cells[0] !== 'Feature') {
        out.push({
          heading: false,
          text: `• ${cells[0]}\nSent: ${cells[1]}\nTo: ${cells[2]}`,
        });
      }
    } else {
      out.push({
        heading: false,
        text: clean(line.replace(/^- /, '• ')),
      });
    }
  }
  return out;
};

const build = () =>
  JSON.stringify(
    {privacy: blocks('privacy-policy.md'), terms: blocks('terms.md')},
    null,
    2,
  ) + '\n';

module.exports = {build, OUT};
if (require.main === module) {
  fs.writeFileSync(OUT, build());
}
