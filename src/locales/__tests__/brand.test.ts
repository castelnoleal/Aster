import fs from 'fs';
import path from 'path';

const LOCALES = path.join(__dirname, '..');
const OLD_NAMES = /PocketPal|PalsHub|(?<![A-Za-z])Pals?(?![a-z])/;

const texts = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value.replace(/\{\{\w+\}\}/g, '')]
    : value && typeof value === 'object'
      ? Object.values(value).flatMap(texts)
      : [];

describe('wording', () => {
  it.each(fs.readdirSync(LOCALES).filter(file => file.endsWith('.json')))(
    '%s uses no name from before Aster',
    file => {
      const all = texts(
        JSON.parse(fs.readFileSync(path.join(LOCALES, file), 'utf8')),
      );
      expect(all.filter(text => OLD_NAMES.test(text))).toEqual([]);
    },
  );

  it('shows the same privacy policy and terms as the published ones', () => {
    const {build, OUT} = require('../../../scripts/bundle-legal');
    expect(fs.readFileSync(OUT, 'utf8')).toBe(build());
  });
});
