import {draftFromMessage} from '../draft';

const day = new Date(2026, 11, 27);

describe('draftFromMessage', () => {
  it('keeps a reply as a note', () => {
    expect(draftFromMessage('Hello there', day)).toEqual({
      path: 'notes/aster-2026-12-27.md',
      content: 'Hello there\n',
    });
  });

  it('sends a single code block as its own file', () => {
    expect(
      draftFromMessage('Here:\n```python\nprint(1)\n```\nDone', day),
    ).toEqual({path: 'aster/2026-12-27.py', content: 'print(1)\n'});
  });

  it('keeps several blocks together with their explanation', () => {
    const text = '```js\na\n```\nand\n```js\nb\n```';
    expect(draftFromMessage(text, day).content).toBe(`${text}\n`);
  });
});
