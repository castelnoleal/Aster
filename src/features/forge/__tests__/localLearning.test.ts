import type {Profile} from '../core';
import {
  EPOCHS,
  activeWeights,
  prepareRanker,
  startRanker,
  resumeRanker,
  trainEpoch,
  finishRanker,
  rankScore,
  words,
  validArtifact,
  promoteRanker,
  rollbackRanker,
  importRanker,
  currentCheckpoint,
} from '../localLearning';
import {pauseReason, type TrainingSignals} from '../trainingPolicy';
const topics = [
  'Refund policy eligibility requires original purchase receipt and intact packaging.',
  'Warranty replacement covers defective products purchased within twelve calendar months.',
  'Shipping courier dispatch occurs every weekday before afternoon delivery cutoff.',
  'Inventory counts are reconciled nightly against warehouse stock records and ledgers.',
  'Employee onboarding includes mandatory privacy orientation and account setup checklist.',
  'Customer support requests are assigned priority based on urgency and business impact.',
  'Payment options include card transfers authorized bank transactions and cash settlement.',
  'Service cancellation requires signed notice provided thirty days before renewal.',
  'Store opening hours change during national holidays and seasonal inventory work.',
];
const profile: Profile = {
  id: 'shop-id',
  name: 'Shop',
  purpose: 'Support',
  instructions: '',
  checkpoint: '',
  revision: '',
  modelId: 'model-id',
  knowledge: topics.map((text, i) => ({title: 'Guide ' + i, text})),
  examples: [
    {
      prompt: 'Evaluation secret question',
      answer: 'Evaluation secret answer',
      split: 'eval',
    },
  ],
};
const train = (p = profile) => {
  const data = prepareRanker(p);
  let checkpoint = startRanker(p, data);
  for (let i = 0; i < EPOCHS; i++) checkpoint = trainEpoch(checkpoint, data);
  return finishRanker(checkpoint, data, 1);
};
test('actually updates bounded weights, reduces training loss, holds out passages', () => {
  const candidate = train();
  expect(candidate.weights.some(w => w !== 0)).toBe(true);
  expect(
    candidate.weights.every(w => Number.isFinite(w) && Math.abs(w) <= 4),
  ).toBe(true);
  expect(candidate.report.finalLoss < candidate.report.initialLoss).toBe(true);
  expect(candidate.report.heldOut).toBe(3);
  const q = words('warranty defective products');
  const passage = {title: 'Guide 1', text: topics[1]};
  expect(
    rankScore(q, passage, candidate.weights) !== rankScore(q, passage),
  ).toBe(true);
  expect(
    rankScore(
      q,
      {title: 'warranty', text: 'completely unrelated'},
      candidate.weights,
    ),
  ).toBe(0);
});
test('checkpoint resume deterministically matches uninterrupted training', () => {
  const data = prepareRanker(profile);
  let interrupted = startRanker(profile, data);
  interrupted = trainEpoch(interrupted, data);
  interrupted = JSON.parse(JSON.stringify(interrupted));
  const persisted = {...profile, ranker: {checkpoint: interrupted}};
  expect(currentCheckpoint(persisted)).toEqual(interrupted);
  let next = resumeRanker(profile, data, interrupted);
  while (next.epoch < EPOCHS) next = trainEpoch(next, data);
  expect(finishRanker(next, data, 1)).toEqual(train());
  expect(currentCheckpoint({...persisted, modelId: 'different'})).toBe(
    undefined,
  );
});
test('candidate activation, rollback and stale corpus safeguards', () => {
  const candidate = train();
  expect(validArtifact(profile, candidate)).toBe(true);
  const activated = promoteRanker({...profile, ranker: {candidate}});
  expect(activeWeights(activated)).toEqual(candidate.weights);
  expect(activeWeights(rollbackRanker(activated))).toBe(undefined);
  expect(
    activeWeights({...activated, knowledge: profile.knowledge.slice(1)}),
  ).toBe(undefined);
  expect(activeWeights({...activated, modelId: 'other'})).toBe(undefined);
  expect(() =>
    promoteRanker({
      ...profile,
      ranker: {
        candidate: {
          ...candidate,
          report: {...candidate.report, candidateMRR: 0},
        },
      },
    }),
  ).toThrow();
});
test('import recomputes metrics and rejects invalid or mismatched artifacts', () => {
  const candidate = train();
  const imported = importRanker(profile, {
    ...candidate,
    report: {candidateMRR: 999},
  });
  expect(imported.report.candidateMRR).toBe(candidate.report.candidateMRR);
  expect(() => importRanker(profile, {...candidate, weights: [NaN]})).toThrow();
  expect(() => importRanker({...profile, id: 'another'}, candidate)).toThrow();
});
test('explicit evaluation examples are not used to derive training data', () => {
  const changed = {
    ...profile,
    examples: [
      {
        prompt: 'Totally changed eval question',
        answer: 'Other eval answer',
        split: 'eval' as const,
      },
    ],
  };
  expect(train(changed)).toEqual(train(profile));
  expect(() =>
    prepareRanker({...profile, knowledge: profile.knowledge.slice(0, 1)}),
  ).toThrow();
});
test('device policy pauses for background, low battery, memory, heat or busy models', () => {
  const safe: TrainingSignals = {
    foreground: true,
    busy: false,
    battery: 0.9,
    charging: false,
    availableBytes: 512 * 1024 * 1024,
    thermal: 0,
  };
  expect(pauseReason(safe)).toBe(undefined);
  for (const changes of [
    {foreground: false},
    {busy: true},
    {battery: 0.1},
    {battery: -1},
    {availableBytes: 0},
    {thermal: 3},
  ])
    expect(typeof pauseReason({...safe, ...changes})).toBe('string');
  expect(pauseReason({...safe, battery: 0.1, charging: true})).toBe(undefined);
});
