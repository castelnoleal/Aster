import {chatGptAccessToken} from '../services/connections/chatgpt';
import type {
  CompletionResult,
  CompletionStreamData,
} from '../utils/completionTypes';
import type {RemoteModelInfo} from '../utils/types';

import {
  buildHeaders,
  fetchWithTimeout,
  normalizeUrl,
  resolveTimeout,
} from './http';
import type {StreamChatParams} from './openai';
import type {RemoteEndpoint} from './servers';
import {partsOf, runEventStream, textOf} from './streamRun';

/** OpenAI's Responses API, paid for by the user's own ChatGPT plan. */
export const CHATGPT_PLAN_URL = 'https://api.openai.com';

export async function fetchChatGptModels(
  url: string,
  timeoutMs?: number,
): Promise<RemoteModelInfo[]> {
  const response = await fetchWithTimeout(
    `${normalizeUrl(url)}/v1/models`,
    {headers: buildHeaders(await chatGptAccessToken())},
    {timeoutMs: resolveTimeout(timeoutMs, 30000)},
  );
  if (!response.ok) {
    throw new Error(describe(response.status, undefined));
  }
  const body = await response.json();
  return (body.models ?? [])
    .filter((model: any) => model.visibility === 'list')
    .map((model: any) => ({
      id: model.slug,
      object: 'model',
      owned_by: 'openai',
    }));
}

type Item = Record<string, unknown>;

/** The app's chat history in the Responses shape. */
export function toResponsesBody(params: StreamChatParams): Item {
  const instructions: string[] = [];
  const input: Item[] = [];
  for (const message of params.messages as any[]) {
    if (message.role === 'system' || message.role === 'developer') {
      instructions.push(textOf(message.content));
    } else if (message.role === 'tool') {
      input.push({
        type: 'function_call_output',
        call_id: message.tool_call_id,
        output: textOf(message.content),
      });
    } else if (message.role === 'assistant') {
      const text = textOf(message.content);
      if (text.trim()) {
        input.push({
          role: 'assistant',
          content: [{type: 'output_text', text}],
        });
      }
      for (const call of message.tool_calls ?? []) {
        input.push({
          type: 'function_call',
          call_id: call.id,
          name: call.function.name,
          arguments: call.function.arguments || '{}',
        });
      }
    } else {
      const content = partsOf(message.content).flatMap((part): Item[] =>
        part.type === 'image_url'
          ? [{type: 'input_image', image_url: part.image_url?.url}]
          : part.text
            ? [{type: 'input_text', text: part.text}]
            : [],
      );
      if (content.length) {
        input.push({role: 'user', content});
      }
    }
  }
  const format = params.response_format;
  return {
    model: params.model,
    store: false,
    stream: true,
    input,
    ...(instructions.length ? {instructions: instructions.join('\n\n')} : {}),
    ...(params.tools?.length
      ? {
          tools: params.tools.map(tool => ({
            type: 'function',
            name: tool.function.name,
            description: tool.function.description,
            parameters: tool.function.parameters ?? {type: 'object'},
            strict: false,
          })),
          ...(params.tool_choice === 'none' ? {tool_choice: 'none'} : {}),
        }
      : {}),
    ...(format?.type === 'json_schema'
      ? {
          text: {
            format: {
              type: 'json_schema',
              name: format.json_schema.name ?? 'response',
              schema: format.json_schema.schema,
            },
          },
        }
      : {}),
    ...(params.reasoning?.effort
      ? {reasoning: {effort: params.reasoning.effort}}
      : {}),
  };
}

const CODES: Record<string, string> = {
  subscription_sharing_usage_limit_exceeded:
    'Your ChatGPT plan has reached its limit for now. Check Usage in ChatGPT settings.',
  subscription_sharing_usage_unavailable:
    'Your ChatGPT plan cannot be used right now. Try again later.',
  subscription_sharing_user_not_eligible:
    'This ChatGPT account or workspace does not allow plan use in other apps.',
  subscription_sharing_invalid_user:
    'ChatGPT is no longer connected. Connect it again in Connections.',
};

const describe = (status: number, body: any): string =>
  CODES[body?.error?.code] ??
  (status === 401
    ? CODES.subscription_sharing_invalid_user
    : `ChatGPT error: ${body?.error?.message ?? status}`);

export async function streamChatGptPlan(
  params: StreamChatParams,
  endpoint: RemoteEndpoint,
  signal?: AbortSignal,
  onToken?: (data: CompletionStreamData) => void,
): Promise<CompletionResult> {
  // Tokens last an hour, so every turn asks for a current one.
  const token = await chatGptAccessToken();
  return runEventStream({
    url: `${normalizeUrl(endpoint.url)}/v1/responses`,
    headers: buildHeaders(token),
    body: toResponsesBody(params),
    timeoutMs: endpoint.timeoutMs,
    signal,
    onToken,
    describeError: describe,
    onEvent: (event, turn) => {
      switch (event.type) {
        case 'response.output_text.delta':
          turn.addText(event.delta);
          break;
        case 'response.refusal.delta':
          turn.addText(event.delta);
          break;
        case 'response.reasoning_summary_text.delta':
          turn.addReasoning(event.delta);
          break;
        case 'response.output_item.added':
          if (event.item?.type === 'function_call') {
            turn.startCall(
              event.output_index,
              event.item.call_id,
              event.item.name,
            );
          }
          break;
        case 'response.function_call_arguments.delta':
          turn.addArguments(event.output_index, event.delta);
          break;
        case 'response.completed':
          turn.finish = 'stop';
          turn.tokensEvaluated = event.response?.usage?.input_tokens;
          turn.tokensPredicted = event.response?.usage?.output_tokens;
          break;
        case 'response.incomplete':
          turn.finish =
            event.response?.incomplete_details?.reason === 'content_filter'
              ? 'blocked'
              : 'length';
          break;
        case 'response.failed':
        case 'error': {
          const error = event.response?.error ?? event.error ?? event;
          throw new Error(describe(0, {error}));
        }
      }
    },
  });
}
