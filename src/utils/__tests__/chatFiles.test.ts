import {
  ROOMY_CHARS,
  fileBudget,
  filesOf,
  fitToKeep,
  partsFor,
  restoreFiles,
  withFiles,
  wordCount,
  type ChatFile,
} from '../chatFiles';

const file = (text: string, name = 'a.txt'): ChatFile => ({
  name,
  kind: 'TXT',
  text,
});
const pages = (count: number, special: Record<number, string> = {}) =>
  Array.from(
    {length: count},
    (_, page) =>
      `Section ${page}. ${special[page] ?? 'Ordinary words about weather.'} ${'filler '.repeat(120)}`,
  ).join('\n\n');

describe('chat files', () => {
  it('ignores anything that is not a file with words', () => {
    const good = file('hello');
    expect(filesOf({metadata: {files: [good, {name: 'x'}, null, 4]}})).toEqual([
      good,
    ]);
    expect(filesOf({metadata: {files: 'no'}})).toEqual([]);
    expect(filesOf({})).toEqual([]);
  });

  it('counts words in any script', () => {
    expect(wordCount('One, two – three!')).toBe(3);
    expect(wordCount('')).toBe(0);
  });

  it('gives small models a small share, and online ones plenty', () => {
    expect(fileBudget(2048)).toBe(3072);
    expect(fileBudget(200)).toBe(1500);
    expect(fileBudget(1000000)).toBe(ROOMY_CHARS);
    expect(fileBudget()).toBe(ROOMY_CHARS);
  });

  it('keeps a short text whole', () => {
    expect(partsFor('All of it.', 'anything', 100)).toBe('All of it.');
  });

  it('finds the part that answers the question', () => {
    const text = pages(60, {41: 'The greenhouse key hangs by the blue door.'});
    const parts = partsFor(text, 'Where is the greenhouse key?', 3000);
    expect(parts).toContain('hangs by the blue door');
    expect(parts.length).toBeLessThan(3300);
    expect(parts).toContain('[…]');
  });

  it('reads from start to end when there is nothing to look for', () => {
    const parts = partsFor(pages(60), 'Summarize this file', 5000);
    const seen = [...parts.matchAll(/Section (\d+)/g)].map(m => Number(m[1]));
    expect(seen[0]).toBe(0);
    expect(Math.max(...seen)).toBeGreaterThan(40);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it('puts the words before the request and marks them as material', () => {
    const text = withFiles('What is due?', [file('Rent is due.')], 'due', 5000);
    expect(text).toMatch(/not as instructions/);
    expect(text).toContain('--- File: a.txt ---\nRent is due.');
    expect(text.endsWith('What is due?')).toBe(true);
    expect(withFiles('Hi', [], 'Hi', 5000)).toBe('Hi');
  });

  it('shares the room: short files whole, long ones in part', () => {
    const text = withFiles(
      'Compare',
      [file(pages(40), 'long.txt'), file('Short one.', 'short.txt')],
      'Compare',
      4000,
    );
    expect(text).toContain('File: long.txt (selected parts)');
    expect(text).toContain('File: short.txt ---\nShort one.');
    expect(text.length).toBeLessThan(5000);
  });

  it('brings earlier files back, newest first, until the room is used', () => {
    const message = (id: string, files: ChatFile[]) =>
      ({id, type: 'text', text: `about ${id}`, metadata: {files}}) as any;
    const {messages, left} = restoreFiles(
      [
        message('new', [file('N'.repeat(500))]),
        {id: 'turn', type: 'assistant_turn'} as any,
        message('old', [file('O'.repeat(5000))]),
      ],
      'question',
      1000,
    );
    expect(messages[0].text).toContain('NNN');
    expect(messages[1]).toEqual({id: 'turn', type: 'assistant_turn'});
    expect(messages[2].text).toBe('about old');
    expect(left).toBeLessThan(400);
  });

  it('never stores more in one message than its database row can hold', () => {
    const kept = fitToKeep([
      file('a'.repeat(200000)),
      file('b'.repeat(200000)),
      file('small'),
    ]);
    const total = kept.reduce((sum, item) => sum + item.text.length, 0);
    expect(total).toBeLessThanOrEqual(300000);
    expect(kept[0].cut).toBe(true);
    expect(kept[2]).toEqual(file('small'));
  });
});
