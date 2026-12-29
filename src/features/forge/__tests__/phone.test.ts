import {addKnowledge, privatePrompt, retrieve, MAX_SOURCE} from '../phone';
import type {Profile} from '../core';

const profile: Profile = {
  id: 'abc',
  name: 'Shop AI',
  purpose: 'Support',
  instructions: 'Be clear',
  checkpoint: '',
  revision: '',
  modelId: 'local',
  knowledge: [],
  examples: [],
};
test('deduplicates import and rejects oversized documents without mutating profile', () => {
  const doc = {title: 'Policy', text: 'Refunds take seven days.'};
  expect(addKnowledge(profile, [doc, doc]).knowledge).toEqual([doc]);
  expect(profile.knowledge).toEqual([]);
  expect(() =>
    addKnowledge(profile, [{title: 'Large', text: 'x'.repeat(MAX_SOURCE + 1)}]),
  ).toThrow();
});
test('retrieves late passages and excludes held-out evaluation examples', () => {
  const p = addKnowledge(profile, [
    {
      title: 'Manual',
      text: 'filler '.repeat(2000) + 'Warranty replacement lasts 24 months.',
    },
  ]);
  p.examples = [
    {prompt: 'Warranty?', answer: 'Do not leak eval', split: 'eval'},
    {prompt: 'Warranty?', answer: 'Bring receipt', split: 'train'},
  ];
  const result = privatePrompt(p, 'Warranty');
  expect(result.user).toContain('24 months');
  expect(result.user).toContain('Bring receipt');
  expect(result.user).not.toContain('Do not leak eval');
  expect(result.sources).toContain('Manual');
});
test('irrelevant documents do not enter the prompt and questions are bounded', () => {
  expect(
    retrieve(
      addKnowledge(profile, [{title: 'Policy', text: 'Bananas'}]),
      'Refund policy unknown',
    ),
  ).toEqual([]);
  expect(() => privatePrompt(profile, ' ')).toThrow();
});
