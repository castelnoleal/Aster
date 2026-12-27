import type {PortraitFrame} from '../../assets/familiars';
import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';

export type FamiliarMood =
  | 'idle'
  | 'listening'
  | 'reading'
  | 'thinking'
  | 'speaking'
  | 'concerned';
export type FamiliarReaction = 'greet' | 'leap' | 'twirl' | 'pet' | 'tickle';
export type Pose =
  | 'rest'
  | 'tiltLeft'
  | 'tiltRight'
  | 'stretch'
  | 'leanIn'
  | 'nod'
  | 'duck'
  | 'proud';

/** One beat of a familiar's performance. */
export interface Beat {
  frame: PortraitFrame;
  ms: number;
  pose?: Pose;
}

export const RESTING_FRAME: Record<FamiliarMood, PortraitFrame> = {
  idle: 'idle',
  listening: 'idle',
  reading: 'left',
  thinking: 'right',
  speaking: 'idle',
  concerned: 'concerned',
};

/** Left alone this long, a familiar may doze until it is touched. */
export const DOZE_AFTER_MS = 30000;
/** Taps closer together than this build from a greeting to a twirl. */
export const COMBO_MS = 650;

/** Sideways strokes in one touch that count as tickling. */
export const TICKLE_TURNS = 4;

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
  if (mood === 'reading') {
    // Follows the lines of a page from side to side.
    return [
      {frame: 'left', ms: 420, pose: 'nod'},
      {frame: 'idle', ms: 200, pose: 'nod'},
      {frame: 'right', ms: 420, pose: 'nod'},
      ...(roll < 0.3 ? BLINK : []),
    ];
  }
  if (mood === 'speaking') {
    return roll < 0.35
      ? BLINK
      : [
          {frame: roll < 0.7 ? 'smile' : 'idle', ms: 320, pose: 'nod'},
          {frame: 'idle', ms: 260},
          {
            frame: 'idle',
            ms: 340,
            pose: length < 0.5 ? 'tiltLeft' : 'tiltRight',
          },
        ];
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
  if (roll < 0.34) {
    return BLINK;
  }
  if (roll < 0.44) {
    return [...BLINK, {frame: 'idle', ms: 110}, ...BLINK];
  }
  if (roll < 0.56) {
    return [{frame: 'left', ms: hold}];
  }
  if (roll < 0.68) {
    return [{frame: 'right', ms: hold}];
  }
  if (roll < 0.75) {
    return [
      {frame: 'idle', ms: hold, pose: length < 0.5 ? 'tiltLeft' : 'tiltRight'},
    ];
  }
  if (roll < 0.81) {
    // A long stretch with the eyes shut.
    return [
      {frame: 'half', ms: 240},
      {frame: 'closed', ms: 700, pose: 'stretch'},
      {frame: 'half', ms: 160},
    ];
  }
  if (roll < 0.87) {
    // Something moved over there: a double take.
    return [
      {frame: 'left', ms: 420},
      {frame: 'right', ms: 620, pose: 'tiltRight'},
      {frame: 'idle', ms: 200, pose: 'leanIn'},
    ];
  }
  if (roll < 0.92) {
    // Hides below the edge, then looks to see whether you noticed.
    return [
      {frame: 'half', ms: 200, pose: 'duck'},
      {frame: 'closed', ms: 650, pose: 'duck'},
      {frame: 'idle', ms: 420, pose: 'leanIn'},
      {frame: 'smile', ms: 1100},
    ];
  }
  if (roll < 0.96) {
    return [{frame: 'smile', ms: 1500, pose: 'proud'}];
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
