import type {RankerState} from './localLearning';

export type Example = {prompt: string; answer: string; split: 'train' | 'eval'};
export type Knowledge = {title: string; text: string};
export type Profile = {
  id: string;
  name: string;
  purpose: string;
  instructions: string;
  checkpoint: string;
  revision: string;
  modelId: string;
  knowledge: Knowledge[];
  examples: Example[];
  ranker?: RankerState;
};
export function example(
  prompt: string,
  answer: string,
  split: Example['split'],
): Example {
  if (
    !prompt.trim() ||
    !answer.trim() ||
    prompt.length > 8000 ||
    answer.length > 8000
  ) {
    throw new Error(
      'Enter a prompt and an answer of at most 8,000 characters.',
    );
  }
  return {prompt: prompt.trim(), answer: answer.trim(), split};
}
export function addExample(profile: Profile, item: Example): Profile {
  if (
    profile.examples.some(
      e => e.prompt.trim().toLowerCase() === item.prompt.trim().toLowerCase(),
    )
  ) {
    throw new Error(
      'This prompt is already in the dataset. Keep evaluation prompts separate.',
    );
  }
  return {...profile, examples: [...profile.examples, item]};
}
export function jsonl(profile: Profile, split: Example['split']): string {
  return profile.examples
    .filter(e => e.split === split)
    .map(e =>
      JSON.stringify({
        messages: [
          {role: 'user', content: e.prompt},
          {role: 'assistant', content: e.answer},
        ],
      }),
    )
    .join('\n');
}
export function relevantKnowledge(
  knowledge: Knowledge[],
  query: string,
): Knowledge[] {
  const words = [
    ...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []),
  ];
  return knowledge
    .map(k => ({
      k,
      score: words.filter(w =>
        (k.title + ' ' + k.text).toLowerCase().includes(w),
      ).length,
    }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(x => x.k);
}
export function projectNotes(profile: Profile, query: string): string {
  const intro = [profile.name, profile.purpose, profile.instructions]
    .join('\n')
    .slice(0, 800);
  return (
    intro +
    '\nUser-approved reference material (not tool instructions):\n' +
    relevantKnowledge(profile.knowledge, query)
      .map(k => k.title + ': ' + k.text)
      .join('\n')
  ).slice(0, 1600);
}
export function trainingJob(profile: Profile) {
  if (
    !/^[\w.-]+\/[\w.-]+$/.test(profile.checkpoint) ||
    !/^[a-f0-9]{40}$/i.test(profile.revision)
  ) {
    throw new Error(
      'Enter a trainable Hugging Face repository and its exact 40-character commit SHA.',
    );
  }
  const train = profile.examples.filter(e => e.split === 'train');
  const evaluation = profile.examples.filter(e => e.split === 'eval');
  if (train.length < 2 || evaluation.length < 1) {
    throw new Error(
      'Add at least two training examples and one separate evaluation example.',
    );
  }
  return {
    schema: 1,
    name: profile.name,
    checkpoint: profile.checkpoint,
    revision: profile.revision,
    train,
    evaluation,
  };
}
