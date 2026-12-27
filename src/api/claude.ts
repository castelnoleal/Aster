import type {
  CompletionResult,
  CompletionStreamData,
} from '../utils/completionTypes';
import type {RemoteModelInfo} from '../utils/types';

import {fetchWithTimeout, normalizeUrl, resolveTimeout} from './http';
import type {StreamChatParams} from './openai';
import type {RemoteEndpoint} from './servers';
import {partsOf, runEventStream, textOf} from './streamRun';

/** Anthropic's own Messages API, called from the phone with the user's key. */
export const CLAUDE_URL = 'https://api.anthropic.com';
const VERSION = '2026-10-21';
/** Thinking counts towards the limit, so a small one would cut answers off. */
const DEFAULT_MAX_TOKENS = 8192;

const headers = (apiKey?: string) => ({
  'Content-Type': 'application/json',
  'anthropic-version': VERSION,
  ...(apiKey ? {'x-api-key': apiKey} : {}),
});

export async function fetchClaudeModels(
  url: string,
  apiKey?: string,
  timeoutMs?: number,
): Promise<RemoteModelInfo[]> {
  const response = await fetchWithTimeout(
    `${normalizeUrl(url)}/v1/models?limit=100`,
    {headers: headers(apiKey)},
    {timeoutMs: resolveTimeout(timeoutMs, 30000)},
  );
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? 'Unauthorized: Invalid or missing API key'
        : `Server error: ${response.status}`,
    );
  }
  const body = await response.json();
  return (body.data ?? []).map((model: any) => ({
    id: model.id,
    object: 'model',
    owned_by: 'anthropic',
    architecture: {input_modalities: ['text', 'image']},
  }));
}

type Block = Record<string, unknown>;

const toBlocks = (content: unknown): Block[] =>
  partsOf(content).flatMap((part): Block[] => {
    if (part.type === 'image_url' && part.image_url?.url) {
      const inline = /^data:([^;]+);base64,(.*)$/s.exec(part.image_url.url);
      return [
        {
          type: 'image',
          source: inline
            ? {type: 'base64', media_type: inline[1], data: inline[2]}
            : {type: 'url', url: part.image_url.url},
        },
      ];
    }
    return part.text?.trim() ? [{type: 'text', text: part.text}] : [];
  });

const parseArguments = (raw: unknown): object => {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
};

/** The app's chat history in Anthropic's shape. */
export function toClaudeBody(params: StreamChatParams): Block {
  const system: string[] = [];
  const messages: {role: 'user' | 'assistant'; content: Block[]}[] = [];
  const push = (role: 'user' | 'assistant', content: Block[]) => {
    if (!content.length) {
      return;
    }
    const last = messages[messages.length - 1];
    if (last?.role === role) {
      last.content.push(...content);
    } else {
      messages.push({role, content});
    }
  };
  for (const message of params.messages as any[]) {
    switch (message.role) {
      case 'system':
      case 'developer':
        system.push(textOf(message.content));
        break;
      case 'tool':
        push('user', [
          {
            type: 'tool_result',
            tool_use_id: message.tool_call_id,
            content: textOf(message.content) || '(no output)',
          },
        ]);
        break;
      case 'assistant':
        push('assistant', [
          ...toBlocks(message.content),
          ...(message.tool_calls ?? []).map((call: any) => ({
            type: 'tool_use',
            id: call.id,
            name: call.function.name,
            input: parseArguments(call.function.arguments),
          })),
        ]);
        break;
      default:
        push('user', toBlocks(message.content));
    }
  }
  // The API needs the user to speak first; a familiar's greeting comes before.
  while (messages[0]?.role === 'assistant') {
    messages.shift();
  }

  const limit = params.samplers.n_predict;
  const stops = ([] as string[])
    .concat(params.stop ?? [])
    .filter(s => s.trim());
  const format = params.response_format;
  const choice = params.tool_choice;
  return {
    model: params.model,
    max_tokens:
      typeof limit === 'number' && limit > 0 ? limit : DEFAULT_MAX_TOKENS,
    stream: true,
    messages,
    ...(system.length ? {system: system.join('\n\n')} : {}),
    ...(stops.length ? {stop_sequences: stops} : {}),
    ...(params.tools?.length
      ? {
          tools: params.tools.map(tool => ({
            name: tool.function.name,
            description: tool.function.description,
            input_schema: tool.function.parameters ?? {type: 'object'},
          })),
          ...(choice === 'none' ? {tool_choice: {type: 'none'}} : {}),
        }
      : {}),
    ...(format?.type === 'json_schema'
      ? {
          output_config: {
            format: {type: 'json_schema', schema: format.json_schema.schema},
          },
        }
      : {}),
  };
}

const ERRORS: Record<number, string> = {
  401: 'Claude did not accept the API key. Check it in Connections.',
  429: 'Claude is asking for a short pause. Wait a moment and try again.',
  529: 'Claude is busy right now. Try again shortly.',
};

export function streamClaude(
  params: StreamChatParams,
  endpoint: RemoteEndpoint,
  signal?: AbortSignal,
  onToken?: (data: CompletionStreamData) => void,
): Promise<CompletionResult> {
  return runEventStream({
    url: `${normalizeUrl(endpoint.url)}/v1/messages`,
    headers: headers(endpoint.apiKey),
    body: toClaudeBody(params),
    timeoutMs: endpoint.timeoutMs,
    signal,
    onToken,
    describeError: (status, body) =>
      /credit balance/i.test(body?.error?.message ?? '')
        ? 'Your Claude API credit has run out. Max, Ultra and Team plans include monthly credit you can claim on claude.ai.'
        : ERRORS[status],
    onEvent: (event, turn) => {
      switch (event.type) {
        case 'message_start':
          turn.tokensEvaluated = event.message?.usage?.input_tokens;
          break;
        case 'content_block_start':
          if (event.content_block?.type === 'tool_use') {
            turn.startCall(
              event.index,
              event.content_block.id,
              event.content_block.name,
            );
          }
          break;
        case 'content_block_delta':
          if (event.delta?.type === 'text_delta') {
            turn.addText(event.delta.text);
          } else if (event.delta?.type === 'thinking_delta') {
            turn.addReasoning(event.delta.thinking);
          } else if (event.delta?.type === 'input_json_delta') {
            turn.addArguments(event.index, event.delta.partial_json);
          }
          break;
        case 'message_delta': {
          const reason = event.delta?.stop_reason;
          if (reason) {
            turn.finish =
              reason === 'max_tokens' ||
              reason === 'model_context_window_exceeded'
                ? 'length'
                : reason === 'refusal'
                  ? 'blocked'
                  : 'stop';
          }
          turn.tokensPredicted = event.usage?.output_tokens;
          break;
        }
        case 'error':
          throw new Error(event.error?.message ?? 'Claude could not reply');
      }
    },
  });
}
