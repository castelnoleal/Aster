import {
  MAX_PROJECT_NOTES,
  notesFragment,
  rankExcerpts,
  searchTerms,
  withExcerpts,
} from '../projectContext';

const candidate = (chatId: string, text: string, time = 1) => ({
  chatId,
  title: `Title ${chatId}`,
  text,
  time,
});

describe('project context', () => {
  it('ignores short and common words', () => {
    expect(searchTerms('What about the launch budget please')).toEqual([
      'launch',
      'budget',
    ]);
  });

  it('keeps one excerpt per chat, best match first, two at most', () => {
    const result = rankExcerpts(
      [
        candidate('a', 'launch only', 1),
        candidate('b', 'launch budget is 500', 2),
        candidate('b', 'launch', 3),
        candidate('c', 'budget only', 9),
        candidate('d', 'nothing relevant'),
      ],
      ['launch', 'budget'],
    );
    expect(result.map(item => item.title)).toEqual(['Title b', 'Title c']);
  });

  it('trims a long match around the first hit', () => {
    const [hit] = rankExcerpts(
      [candidate('a', `${'x'.repeat(500)}budget${'y'.repeat(500)}`)],
      ['budget'],
    );
    expect(hit.text).toHaveLength(320);
    expect(hit.text).toContain('budget');
  });

  it('adds nothing when there is no context', () => {
    expect(notesFragment('  ')).toBeUndefined();
    expect(withExcerpts('Hello', [])).toBe('Hello');
  });

  it('caps notes and keeps the user message last', () => {
    expect(notesFragment('n'.repeat(5000))!.length).toBeLessThan(
      MAX_PROJECT_NOTES + 80,
    );
    expect(withExcerpts('Hello', [{title: 'T', text: 'body'}])).toMatch(
      /- T: body\n\nMessage:\nHello$/,
    );
  });
});
