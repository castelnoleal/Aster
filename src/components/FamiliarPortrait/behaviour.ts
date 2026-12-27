import type {PortraitFrame} from '../../assets/familiars';
import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';

export type FamiliarMood = 'idle' | 'listening' | 'thinking' | 'concerned';
export type FamiliarReaction = 'greet' | 'leap' | 'twirl' | 'pet';
export type Pose = 'rest' | 'tiltLeft' | 'tiltRight' | 'stretch' | 'leanIn';

/** One beat of a familiar's performance. */
export interface Beat {
  frame: PortraitFrame;
  ms: number;
  pose?: Pose;
}

export const RESTING_FRAME: Record<FamiliarMood, PortraitFrame> = {
  idle: 'idle',
  listening: 'idle',
  thinking: 'right',
  concerned: 'concerned',
};

/** Left alone this long, a familiar may doze until it is touched. */
export const DOZE_AFTER_MS = 30000;
/** Taps closer together than this build from a greeting to a twirl. */
export const COMBO_MS = 650;

const BLINK: Beat[] = [
  {frame: 'half', ms: 60},
  {frame: 'closed', ms: 90},
  {frame: 'half', ms: 70},
];

/**
 * Picks what an unattended familiar does next. `roll` and `length` are 0–1
 * random numbers, passed in so the choice can be tested.
 */
export const nextIdleBeats = (
  mood: FamiliarMood,
  quietMs: number,
  roll: number,
  length: number,
): Beat[] => {
  const hold = 700 + length * 1000;
  if (mood === 'thinking') {
    return roll < 0.3
      ? BLINK
      : roll < 0.65
        ? [{frame: 'left', ms: hold, pose: 'tiltLeft'}]
        : [{frame: 'right', ms: hold, pose: 'tiltRight'}];
  }
  if (mood === 'listening') {
    return roll < 0.55 ? BLINK : [{frame: 'idle', ms: hold, pose: 'leanIn'}];
  }
  if (mood === 'concerned') {
    return BLINK;
  }
  if (quietMs > DOZE_AFTER_MS && roll > 0.7) {
    return [
      {frame: 'half', ms: 450},
      {frame: 'closed', ms: 3500 + length * 2500, pose: 'tiltLeft'},
      {frame: 'half', ms: 300},
    ];
  }
  if (roll < 0.4) {
    return BLINK;
  }
  if (roll < 0.52) {
    return [...BLINK, {frame: 'idle', ms: 110}, ...BLINK];
  }
  if (roll < 0.66) {
    return [{frame: 'left', ms: hold}];
  }
  if (roll < 0.8) {
    return [{frame: 'right', ms: hold}];
  }
  if (roll < 0.88) {
    return [
      {frame: 'idle', ms: hold, pose: length < 0.5 ? 'tiltLeft' : 'tiltRight'},
    ];
  }
  if (roll < 0.94) {
    return [
      {frame: 'half', ms: 240},
      {frame: 'closed', ms: 700, pose: 'stretch'},
      {frame: 'half', ms: 160},
    ];
  }
  return [{frame: 'smile', ms: 1700}];
};

/** Repeated taps escalate: greeting, leap, twirl, then start again. */
export const reactionForTap = (tapsInCombo: number): FamiliarReaction =>
  (['greet', 'leap', 'twirl'] as const)[(tapsInCombo - 1) % 3];

/** What each familiar scatters when it reacts, in a 24×24 box. */
export const SPARKS: Record<FamiliarKey, {path: string; color: string}> = {
  // Blossom petals
  vesper: {path: 'M12 2C18 8 17 16 12 22C7 16 6 8 12 2Z', color: '#EFA9AD'},
  // Forge embers
  cinder: {
    path: 'M12 2C14 8 19 10 17 16C16 21 8 21 7 16C6 12 11 9 12 2Z',
    color: '#F08A4B',
  },
  // Desert stars
  orison: {
    path: 'M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5Z',
    color: '#E9C77B',
  },
  // Slips of moonlight
  mirren: {
    path: 'M14 3A9 9 0 1 0 21 14A7.5 7.5 0 0 1 14 3Z',
    color: '#D3A9CF',
  },
  // Phoenix down
  lyra: {
    path: 'M4 21C5 11 11 4 20 3C20 11 14 17 7 17Z',
    color: '#F3B08A',
  },
  // Griffin feathers
  argus: {
    path: 'M4 21C5 11 11 4 20 3C20 11 14 17 7 17Z',
    color: '#AFC0DE',
  },
};

/** Deeper forms make a bigger show. */
export const SPARK_COUNT: Record<FamiliarForm, number> = {
  light: 5,
  moderate: 8,
  full: 12,
};
