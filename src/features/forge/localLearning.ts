// A small trainable residual relevance model. This is not an LLM/LoRA adapter.
import {sha256, toHex} from '../../utils/sha256';
import type {Profile} from './core';

export const RANKER_KIND = 'aster-knowledge-ranker-v1';
export const EPOCHS = 8;
export const WEIGHT_COUNT = 132;
const MAX_PASSAGES = 96;
const MAX_TEXT = 800000;
const MAX_EXAMPLES = 128;
const STOP = new Set([
  'the',
  'and',
  'for',
  'what',
  'how',
  'with',
  'from',
  'this',
  'that',
  'are',
  'can',
  'you',
  'please',
  'tell',
  'about',
]);
export type Passage = {title: string; text: string; teaching?: boolean};
type Pair = {diff: number[]; baseline: number};
type Check = {positive: number; candidates: Passage[]; query: string[]};

export type RankerCheckpoint = {
  kind: typeof RANKER_KIND;
  profileId: string;
  modelId: string;
  fingerprint: string;
  epoch: number;
  weights: number[];
  initialLoss: number;
};
export type RankerReport = {
  trainPairs: number;
  heldOut: number;
  initialLoss: number;
  finalLoss: number;
  baselineMRR: number;
  candidateMRR: number;
  baselineTop1: number;
  candidateTop1: number;
};
export type RankerArtifact = RankerCheckpoint & {
  report: RankerReport;
  completedAt: number;
};
export type RankerState = {
  active?: RankerArtifact;
  previous?: RankerArtifact;
  candidate?: RankerArtifact;
  checkpoint?: RankerCheckpoint;
};

export function words(text: string, limit = 32): string[] {
  return [
    ...new Set(
      (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter(
        w => !STOP.has(w),
      ),
    ),
  ].slice(0, limit);
}
function hashBucket(word: string) {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++)
    h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return ((h >>> 0) % (WEIGHT_COUNT - 4)) + 4;
}
export function baselineScore(query: string[], p: Passage): number {
  const lower = p.text.toLowerCase();
  const hits = query.filter(w => lower.includes(w)).length;
  if (!hits) return 0;
  return (
    hits * 3 +
    (p.teaching
      ? 1
      : query.filter(w => p.title.toLowerCase().includes(w)).length)
  );
}
function features(query: string[], p: Passage): number[] {
  const x = Array<number>(WEIGHT_COUNT).fill(0);
  const lower = p.text.toLowerCase(),
    title = p.title.toLowerCase();
  const matched = query.filter(w => lower.includes(w));
  if (!matched.length) return x;
  const n = Math.max(1, query.length);
  x[0] = matched.length / n;
  x[1] = query.filter(w => title.includes(w)).length / n;
  x[2] = matched.length && p.teaching ? 1 : 0;
  x[3] =
    matched.length && query.length > 1 && lower.includes(query.join(' '))
      ? 1
      : 0;
  for (const w of matched) x[hashBucket(w)] += 1 / n;
  return x;
}
function dot(a: number[], b: number[]) {
  return a.reduce((sum, v, i) => sum + v * b[i], 0);
}
function boundedWeights(w: unknown): w is number[] {
  return (
    Array.isArray(w) &&
    w.length === WEIGHT_COUNT &&
    w.every(
      x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 4,
    )
  );
}
export function rankScore(
  query: string[],
  p: Passage,
  weights?: number[],
): number {
  const base = baselineScore(query, p);
  // Never bring a zero-match source into the prompt solely on a synthetic model's score.
  if (!base || !weights) return base;
  return Math.max(
    0.001,
    base +
      Math.max(-2, Math.min(2, dot(features(query, p), weights))) *
        Math.max(1, query.length),
  );
}
function trainingExamples(p: Profile) {
  return p.examples.filter(e => e.split === 'train');
}
export function corpusFingerprint(p: Profile) {
  const examples = trainingExamples(p);
  if (
    p.knowledge.length > 40 ||
    examples.length > MAX_EXAMPLES ||
    p.knowledge.reduce((n, k) => n + k.text.length + k.title.length, 0) >
      MAX_TEXT + 8000 ||
    p.knowledge.some(k => k.text.length > 200000 || k.title.length > 200) ||
    examples.some(e => e.prompt.length > 8000 || e.answer.length > 8000)
  ) {
    throw new Error(
      'Knowledge or teaching examples exceed the local training limits.',
    );
  }
  return toHex(
    sha256(
      JSON.stringify([RANKER_KIND, p.id, p.modelId, p.knowledge, examples]),
    ),
  );
}
function compatible(
  p: Profile,
  a: RankerCheckpoint | undefined,
  fingerprint: string,
): a is RankerCheckpoint {
  return (
    !!a &&
    a.kind === RANKER_KIND &&
    a.profileId === p.id &&
    a.modelId === p.modelId &&
    a.fingerprint === fingerprint &&
    Number.isInteger(a.epoch) &&
    a.epoch >= 0 &&
    a.epoch <= EPOCHS &&
    Number.isFinite(a.initialLoss) &&
    a.initialLoss >= 0 &&
    boundedWeights(a.weights)
  );
}
export function validArtifact(
  p: Profile,
  a: RankerArtifact | undefined,
): a is RankerArtifact {
  if (!a) return false;
  try {
    return (
      compatible(p, a, corpusFingerprint(p)) &&
      a.epoch === EPOCHS &&
      !!a.report &&
      Number.isInteger(a.report.trainPairs) &&
      a.report.trainPairs >= 1 &&
      Number.isInteger(a.report.heldOut) &&
      a.report.heldOut >= 2 &&
      [
        a.report.baselineMRR,
        a.report.candidateMRR,
        a.report.baselineTop1,
        a.report.candidateTop1,
      ].every(n => Number.isFinite(n) && n >= 0 && n <= 1) &&
      [a.report.initialLoss, a.report.finalLoss, a.completedAt].every(
        n => Number.isFinite(n) && n >= 0,
      )
    );
  } catch {
    return false;
  }
}
export function activeWeights(p: Profile) {
  const a = p.ranker?.active;
  return validArtifact(p, a) ? a.weights : undefined;
}
function uniquePassages(p: Profile): {p: Passage; query: string[]}[] {
  const seenQueries = new Set<string>();
  const seen = new Set<string>(),
    rows: {p: Passage; query: string[]}[] = [];
  function add(passage: Passage, query: string[]) {
    const key = passage.text.trim().toLowerCase();
    const queryKey = [...query].sort().join(' ');
    if (query.length < 3 || seen.has(key) || seenQueries.has(queryKey)) return;
    seen.add(key);
    seenQueries.add(queryKey);
    rows.push({p: passage, query});
  }
  // Non-overlapping passages in the training/evaluation split. Synthetic queries
  // are deterministic subsets of passage words, not generated factual answers.
  for (const doc of p.knowledge)
    for (let i = 0; i < doc.text.length; i += 800) {
      const text = doc.text.slice(i, i + 800).trim();
      const terms = words(text, 24);
      add(
        {title: doc.title, text},
        terms.length < 9
          ? terms.slice(0, 3)
          : terms.filter((_, j) => j % 3 === 0).slice(0, 8),
      );
    }
  for (const e of trainingExamples(p)) {
    add(
      {
        title: 'Approved teaching example',
        text: (e.prompt + '\n' + e.answer).slice(0, 800),
        teaching: true,
      },
      words(e.prompt, 8),
    );
  }
  if (rows.length <= MAX_PASSAGES) return rows;
  return Array.from(
    {length: MAX_PASSAGES},
    (_, i) => rows[Math.floor((i * (rows.length - 1)) / (MAX_PASSAGES - 1))],
  );
}
export function prepareRanker(p: Profile) {
  const fingerprint = corpusFingerprint(p),
    rows = uniquePassages(p);
  if (!p.modelId) throw new Error('Select a downloaded model first.');
  if (rows.length < 6)
    throw new Error(
      'Add more distinct knowledge. At least six usable passages or examples are needed for training and a separate check.',
    );
  // Separate held-out passage blocks; never use them as training negatives.
  const train = rows.filter((_, i) => i % 3 !== 0),
    held = rows.filter((_, i) => i % 3 === 0);
  const pairs: Pair[] = [];
  for (const row of train) {
    const negatives = train
      .filter(r => r !== row)
      .sort(
        (a, b) => baselineScore(row.query, b.p) - baselineScore(row.query, a.p),
      )
      .slice(0, 2);
    for (const neg of negatives) {
      const positive = features(row.query, row.p),
        negative = features(row.query, neg.p);
      const diff = positive.map((v, i) => v - negative[i]);
      const baseline =
        (baselineScore(row.query, row.p) - baselineScore(row.query, neg.p)) /
        row.query.length;
      pairs.push({diff, baseline});
    }
  }
  const candidates = held.map(r => r.p);
  // Evaluate within unseen passage pool, with indexed target; no training query is reused.
  const checks: Check[] = held.map((r, i) => ({
    positive: i,
    candidates,
    query: r.query,
  }));
  return {fingerprint, pairs, checks};
}
type Prepared = ReturnType<typeof prepareRanker>;
function margin(pair: Pair, w: number[]) {
  return pair.baseline + dot(pair.diff, w);
}
function loss(pairs: Pair[], w: number[]) {
  return (
    pairs.reduce(
      (n, p) =>
        n + Math.log1p(Math.exp(-Math.max(-40, Math.min(40, margin(p, w))))),
      0,
    ) / pairs.length
  );
}
export function startRanker(p: Profile, data: Prepared): RankerCheckpoint {
  const weights = Array<number>(WEIGHT_COUNT).fill(0);
  return {
    kind: RANKER_KIND,
    profileId: p.id,
    modelId: p.modelId,
    fingerprint: data.fingerprint,
    epoch: 0,
    weights,
    initialLoss: loss(data.pairs, weights),
  };
}
export function resumeRanker(
  p: Profile,
  data: Prepared,
  checkpoint?: RankerCheckpoint,
) {
  return compatible(p, checkpoint, data.fingerprint) &&
    checkpoint.epoch <= EPOCHS
    ? checkpoint
    : startRanker(p, data);
}
export function trainEpoch(
  checkpoint: RankerCheckpoint,
  data: Prepared,
): RankerCheckpoint {
  if (
    checkpoint.fingerprint !== data.fingerprint ||
    !boundedWeights(checkpoint.weights) ||
    checkpoint.epoch >= EPOCHS
  )
    throw new Error('Invalid training checkpoint.');
  const weights = [...checkpoint.weights];
  // Pairwise logistic SGD, regularized and clipped. Entirely local; no LLM load.
  for (const pair of data.pairs) {
    const g =
      1 / (1 + Math.exp(Math.max(-40, Math.min(40, margin(pair, weights)))));
    for (let i = 0; i < weights.length; i++)
      weights[i] = Math.max(
        -4,
        Math.min(
          4,
          weights[i] + 0.15 * (g * pair.diff[i] - 0.001 * weights[i]),
        ),
      );
  }
  return {...checkpoint, epoch: checkpoint.epoch + 1, weights};
}
function metrics(checks: Check[], weights?: number[]) {
  let rr = 0,
    top = 0;
  for (const c of checks) {
    const ranks = c.candidates
      .map((p, i) => ({i, score: rankScore(c.query, p, weights)}))
      .sort((a, b) => b.score - a.score || a.i - b.i);
    const position =
      ranks.findIndex(r => r.i === c.positive && r.score > 0) + 1;
    if (position) {
      rr += 1 / position;
      top += position === 1 ? 1 : 0;
    }
  }
  return {mrr: rr / checks.length, top: top / checks.length};
}
export function finishRanker(
  checkpoint: RankerCheckpoint,
  data: Prepared,
  now = Date.now(),
): RankerArtifact {
  if (
    checkpoint.epoch !== EPOCHS ||
    checkpoint.fingerprint !== data.fingerprint ||
    !boundedWeights(checkpoint.weights)
  )
    throw new Error('Training is incomplete.');
  const base = metrics(data.checks),
    candidate = metrics(data.checks, checkpoint.weights);
  return {
    ...checkpoint,
    completedAt: now,
    report: {
      trainPairs: data.pairs.length,
      heldOut: data.checks.length,
      initialLoss: checkpoint.initialLoss,
      finalLoss: loss(data.pairs, checkpoint.weights),
      baselineMRR: base.mrr,
      candidateMRR: candidate.mrr,
      baselineTop1: base.top,
      candidateTop1: candidate.top,
    },
  };
}
export function promoteRanker(p: Profile): Profile {
  const candidate = p.ranker?.candidate;
  if (!validArtifact(p, candidate))
    throw new Error(
      'Train again: the candidate is missing or the knowledge changed.',
    );
  if (
    candidate.report.candidateMRR < candidate.report.baselineMRR ||
    candidate.report.candidateTop1 < candidate.report.baselineTop1
  )
    throw new Error(
      'Candidate scored below the original ranking. Keep the original ranking.',
    );
  return {
    ...p,
    ranker: {
      active: candidate,
      previous: validArtifact(p, p.ranker?.active)
        ? p.ranker?.active
        : undefined,
    },
  };
}
export function rollbackRanker(p: Profile): Profile {
  const previous = p.ranker?.previous;
  return {
    ...p,
    ranker: {active: validArtifact(p, previous) ? previous : undefined},
  };
}

export function currentCheckpoint(p: Profile): RankerCheckpoint | undefined {
  try {
    const checkpoint = p.ranker?.checkpoint;
    if (!checkpoint) return undefined;
    return compatible(p, checkpoint, corpusFingerprint(p))
      ? checkpoint
      : undefined;
  } catch {
    return undefined;
  }
}
export function importRanker(p: Profile, raw: unknown): RankerArtifact {
  const data = prepareRanker(p);
  const a = raw as RankerArtifact | undefined;
  if (!compatible(p, a, data.fingerprint) || a.epoch !== EPOCHS)
    throw new Error(
      'This adapter is not compatible with the selected profile, model and knowledge.',
    );
  // Never trust imported metrics. Re-evaluate the numerical weights locally;
  // this is not cryptographic attestation of how those weights were trained.
  const initial = startRanker(p, data);
  return finishRanker(
    {...initial, epoch: EPOCHS, weights: [...a.weights]},
    data,
  );
}
