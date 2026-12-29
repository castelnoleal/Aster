import {modelStore} from '../../store';
import {LocalCompletionEngine} from '../../api/completionEngines';
import {ModelOrigin} from '../../utils/types';
import type {Profile} from './core';
import {privatePrompt} from './phone';

/** No network route, tools, remote fallback, or chat history. */
export async function answerOnPhone(profile: Profile, question: string) {
  const prompt = privatePrompt(profile, question);
  const model = modelStore.availableModels.find(
    m =>
      m.id === profile.modelId &&
      m.isDownloaded &&
      !m.serverId &&
      m.origin !== ModelOrigin.REMOTE,
  );
  if (!model) throw new Error('Choose a downloaded model first.');
  if (modelStore.isGenerationBusy)
    throw new Error('Wait for the current answer to finish.');
  if (modelStore.activeModelId !== model.id || !modelStore.context) {
    await modelStore.selectModel(model);
  }
  const engine = modelStore.engine;
  const context = modelStore.context;
  if (
    !(engine instanceof LocalCompletionEngine) ||
    !context ||
    modelStore.activeModelId !== model.id ||
    modelStore.activeModel?.origin === ModelOrigin.REMOTE
  ) {
    throw new Error('Could not load the local model.');
  }
  const lease = modelStore.tryAcquireGeneration();
  if (!lease) throw new Error('The model is busy.');
  const onAbort = () => {
    lease.engine.stopCompletion().catch(() => {});
  };
  try {
    if (
      lease.engine !== engine ||
      modelStore.context !== context ||
      modelStore.activeModelId !== model.id ||
      modelStore.activeModel?.origin === ModelOrigin.REMOTE ||
      lease.signal.aborted
    ) {
      throw new Error('The model changed. Try again.');
    }
    lease.signal.addEventListener('abort', onAbort, {once: true});
    modelStore.setInferencing(true);
    const result = await lease.engine.completion({
      messages: [
        {role: 'system', content: prompt.system},
        {role: 'user', content: prompt.user},
      ],
      n_predict: 256,
      temperature: 0.2,
      stop: model.stopWords,
    });
    if (lease.signal.aborted) throw new Error('Answer cancelled.');
    const answer = result.content || result.text;
    if (!answer?.trim())
      throw new Error(
        'The model returned no answer. Try a smaller document or a different model.',
      );
    return {answer, sources: prompt.sources};
  } finally {
    lease.signal.removeEventListener('abort', onAbort);
    modelStore.setInferencing(false);
    lease.end();
  }
}
