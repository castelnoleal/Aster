import {FAMILIAR_KEYS} from '../../../utils/familiars';
import en from '../../../locales/en.json';
import {
  DOZE_AFTER_MS,
  SPARKS,
  nextIdleBeats,
  reactionForTap,
  type FamiliarMood,
} from '../behaviour';

const rolls = Array.from({length: 100}, (_, index) => index / 100);

describe('familiar behaviour', () => {
  it('escalates repeated taps, then starts over', () => {
    expect([1, 2, 3, 4].map(reactionForTap)).toEqual([
      'greet',
      'leap',
      'twirl',
      'greet',
    ]);
  });

  it.each<FamiliarMood>([
    'idle',
    'listening',
    'reading',
    'thinking',
    'speaking',
    'concerned',
  ])('always has a finite act ready while %s', mood => {
    for (const roll of rolls) {
      const beats = nextIdleBeats(mood, 0, roll, 0.5);
      expect(beats.length).toBeGreaterThan(0);
      expect(beats.every(beat => beat.ms > 0)).toBe(true);
    }
  });

  it('dozes only after being left alone, and never mid-task', () => {
    const naps = (mood: FamiliarMood, quiet: number) =>
      rolls.filter(roll =>
        nextIdleBeats(mood, quiet, roll, 0).some(
          beat => beat.frame === 'closed' && beat.ms > 3000,
        ),
      ).length;
    expect(naps('idle', 0)).toBe(0);
    expect(naps('idle', DOZE_AFTER_MS + 1)).toBeGreaterThan(0);
    expect(naps('thinking', DOZE_AFTER_MS + 1)).toBe(0);
  });

  it.each(FAMILIAR_KEYS)('gives %s its own effect and lines', key => {
    expect(SPARKS[key].path).toMatch(/^M/);
    for (const reaction of [
      'greet',
      'leap',
      'twirl',
      'pet',
      'tickle',
    ] as const) {
      expect(en.familiarLines[key][reaction]).toBeTruthy();
    }
  });
});
