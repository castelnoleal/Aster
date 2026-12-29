import test from 'node:test';
import assert from 'node:assert/strict';
import {addExample, example, jsonl, relevantKnowledge, trainingJob, projectNotes} from '../src/features/forge/core.ts';
import {starterWebsite, privateDeploymentConfig, validRepoName} from '../src/features/studio/core.ts';
const base = {id:'1',name:'Shop',purpose:'Retail',instructions:'Be concise',modelId:'m',checkpoint:'owner/model',revision:'a'.repeat(40), knowledge:[],examples:[]};
test('reject empty examples and train/eval overlap', () => {
  assert.throws(()=>example('','x','train'));
  const p=addExample(base,example('Stock','Five','train'));
  assert.throws(()=>addExample(p,example('stock','Six','eval')));
});
test('train export and pinned job', () => {
  let p=addExample(base,example('a','one','train'));
  p=addExample(p,example('b','two','train'));
  p=addExample(p,example('c','three','eval'));
  assert.equal(jsonl(p,'train').split('\n').length,2);
  assert.equal(trainingJob(p).evaluation.length,1);
  assert.throws(()=>trainingJob({...p,revision:'main'}));
  assert.throws(()=>trainingJob(base));
});
test('knowledge ranking and bounded context', () => {
  const knowledge=[{title:'Stock',text:'stock '.repeat(500)},{title:'Other',text:'Receipts'}];
  assert.equal(relevantKnowledge(knowledge,'stock')[0].title,'Stock');
  assert.ok(projectNotes({...base,knowledge},'stock').length<=1600);
});
test('static website escapes input and config binds local', () => {
  assert.ok(!starterWebsite('<script>','&').includes('<script>'));
  assert.ok(starterWebsite('Shop','<img>').includes('&lt;img&gt;'));
  assert.ok(privateDeploymentConfig().startsWith('http://127.0.0.1:8080'));
  assert.equal(validRepoName('../test'),false);
  assert.equal(validRepoName('shop-site'),true);
});
