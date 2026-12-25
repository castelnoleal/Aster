export const MAX_PROJECT_NOTES = 1600;
export const MAX_PROJECT_NAME = 60;
const MAX_EXCERPTS = 2;
const EXCERPT_LENGTH = 320;
const EXCERPT_LEAD = 90;

const COMMON_WORDS = new Set([
  'this',
  'that',
  'with',
  'from',
  'what',
  'have',
  'help',
  'please',
  'about',
]);

export interface ProjectExcerpt {
  title: string;
  text: string;
}

interface Candidate {
  chatId: string;
  title: string;
  text: string;
  time: number;
}

export const searchTerms = (message: string): string[] =>
  [...new Set(message.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])]
    .filter(word => !COMMON_WORDS.has(word))
    .slice(0, 32);

/** Best snippet per chat, most matching terms first, newest breaking ties. */
export const rankExcerpts = (
  candidates: ReadonlyArray<Candidate>,
  terms: ReadonlyArray<string>,
): ProjectExcerpt[] => {
  const best = new Map<
    string,
    {score: number; time: number; excerpt: ProjectExcerpt}
  >();
  for (const {chatId, title, text, time} of candidates) {
    const lower = text.toLowerCase();
    const hits = terms
      .map(term => lower.indexOf(term))
      .filter(index => index >= 0);
    if (!hits.length || hits.length <= (best.get(chatId)?.score ?? 0)) {
      continue;
    }
    const start = Math.max(0, Math.min(...hits) - EXCERPT_LEAD);
    best.set(chatId, {
      score: hits.length,
      time,
      excerpt: {
        title: title.slice(0, 70),
        text: text.slice(start, start + EXCERPT_LENGTH),
      },
    });
  }
  return [...best.values()]
    .sort((a, b) => b.score - a.score || b.time - a.time)
    .slice(0, MAX_EXCERPTS)
    .map(entry => entry.excerpt);
};

/** Stable across a chat, so the local prompt cache keeps working. */
export const notesFragment = (notes: string): string | undefined =>
  notes.trim()
    ? `Pinned project notes (background from the user):\n${notes.trim().slice(0, MAX_PROJECT_NOTES)}`
    : undefined;

/** Sent with one message only; never saved into the chat. */
export const withExcerpts = (
  message: string,
  excerpts: ReadonlyArray<ProjectExcerpt>,
): string =>
  excerpts.length
    ? `Background from other chats in this project:\n${excerpts
        .map(({title, text}) => `- ${title}: ${text}`)
        .join('\n')}\n\nMessage:\n${message}`
    : message;
