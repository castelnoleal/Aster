import type {Pal} from '../types/pal';
import type {OnboardingPalKey} from '../store/onboarding/onboardingPals';

export const FAMILIAR_KEYS = [
  'vesper',
  'cinder',
  'orison',
  'mirren',
  'lyra',
  'argus',
] as const;
export type FamiliarKey = (typeof FAMILIAR_KEYS)[number];

export const FAMILIAR_FORMS = ['light', 'moderate', 'full'] as const;
export type FamiliarForm = (typeof FAMILIAR_FORMS)[number];
export const DEFAULT_FORM: FamiliarForm = 'light';

export const FORM_INSTRUCTIONS: Record<FamiliarForm, string> = {
  light:
    'Give a quick, direct answer to the request. Keep only the essential details.',
  moderate:
    'Give a considered answer. Check important assumptions and explain the main trade-off when relevant.',
  full: 'Examine the request in depth. Check alternatives, constraints and edge cases before answering. Give the conclusion, supporting evidence and any uncertainty. Keep private deliberation private.',
};

/** The built-in definition behind each familiar a chat can be handed to. */
export const FAMILIAR_DEFINITIONS: Partial<
  Record<FamiliarKey, OnboardingPalKey>
> = {
  vesper: 'pip',
  cinder: 'codie',
  orison: 'sage',
  mirren: 'echo',
  lyra: 'muse',
};

export const isFamiliarForm = (value: unknown): value is FamiliarForm =>
  FAMILIAR_FORMS.includes(value as FamiliarForm);

/** Which portrait set belongs to a pal. Renamed or custom pals have none. */
export const familiarKeyFor = (
  pal?: Pick<Pal, 'name' | 'source'> | null,
): FamiliarKey | undefined =>
  pal && pal.source !== 'palshub'
    ? FAMILIAR_KEYS.find(key => key === pal.name?.trim().toLowerCase())
    : undefined;

/** Aster's own familiars first, Vesper leading, then the user's in their order. */
export const inOrder = <T extends Pick<Pal, 'name' | 'source'>>(
  pals: readonly T[],
): T[] => {
  const rank = (pal: T) => {
    const key = familiarKeyFor(pal);
    return key ? FAMILIAR_KEYS.indexOf(key) : FAMILIAR_KEYS.length;
  };
  return [...pals].sort((a, b) => rank(a) - rank(b));
};

/** Tint a user gave their own pal. Built-in familiars follow the app theme. */
export const palTint = (
  pal?: Pick<Pal, 'name' | 'source' | 'color'> | null,
): Pal['color'] | undefined =>
  pal && !familiarKeyFor(pal) ? pal.color : undefined;

// Argus is a live-camera familiar here, so text chats are never handed to him.
const SPECIALISTS: ReadonlyArray<readonly [FamiliarKey, RegExp]> = [
  [
    'cinder',
    /\b(web\s?(site|page|app)|frontend|backend|debug(?:ging)?|type ?script|javascript|python|api integration|html|css|stack trace|write code|fix (the |this )?code|github|git\s+(?:repo|commit|branch)|repositor(?:y|ies)|repo(?:s)?|pull request|workflow|build fail(?:ed|ure)?|compile error|source code|code audit|code review|instapped|app builder|software architecture|android app|apk|aab)\b/i,
  ],
  [
    'lyra',
    /\b(poem|poetry|novel|short story|song lyrics|copywriting|rewrite (my|this) (draft|paragraph)|creative writing)\b/i,
  ],
  [
    'mirren',
    /\b(role[ -]?play|in character|act out|interactive scene|play the role)\b/i,
  ],
  [
    'orison',
    /\b(teach me|study guide|lesson plan|research paper|literature review|explain how|tutor me)\b/i,
  ],
];

/** A better-suited familiar for this message, or undefined to stay put. */
export const suggestSpecialist = (
  text: string,
  current?: FamiliarKey,
): FamiliarKey | undefined => {
  // Only a built-in familiar recommends another; custom pals keep their chat.
  if (!current || current === 'argus') {
    return undefined;
  }
  const match = SPECIALISTS.find(([, pattern]) => pattern.test(text))?.[0];
  return match === current ? undefined : match;
};
