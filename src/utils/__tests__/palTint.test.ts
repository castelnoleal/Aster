import {palTint} from '../familiars';

describe('palTint', () => {
  const color: [string, string] = ['#111111', '#fafafa'];

  it('ignores the stored tint of a built-in familiar, so dark mode stays dark', () => {
    expect(palTint({name: 'Vesper', source: 'local', color})).toBeUndefined();
  });

  it('keeps the tint a user gave their own pal', () => {
    expect(palTint({name: 'My helper', source: 'local', color})).toBe(color);
  });

  it('has none without a pal', () => {
    expect(palTint(undefined)).toBeUndefined();
  });
});
