import {RemoteHttpError} from '../utils/errors';
import type {
  CompletionResult,
  CompletionStreamData,
  ToolCall,
} from '../utils/completionTypes';

import {openEventStream} from './eventStream';
import {CONNECTION_TIMEOUT_MS, IDLE_TIMEOUT_MS, resolveTimeout} from './http';

/** What a provider's events add up to. */
export class TurnAccumulator {
  content = '';
  reasoning = '';
  tokensEvaluated?: number;
  tokensPredicted?: number;
  /** Set by the provider's own "finished" event. */
  finish?: 'stop' | 'length' | 'blocked';
  private calls = new Map<
    string | number,
    {id: string; name: string; args: string}
  >();

  constructor(private onToken?: (data: CompletionStreamData) => void) {}

  addText(text: string) {
    this.content += text;
    this.emit(text);
  }

  addReasoning(text: string) {
    this.reasoning += text;
    this.emit(text);
  }

  startCall(key: string | number, id: string, name: string) {
    this.calls.set(key, {id, name, args: ''});
    this.emit('', [
      {id, type: 'function', function: {name, arguments: ''}} as ToolCall,
    ]);
  }

  addArguments(key: string | number, text: string) {
    const call = this.calls.get(key);
    if (call) {
      call.args += text;
      this.emit('', [
        {
          id: call.id,
          type: 'function',
          function: {name: call.name, arguments: text},
        } as ToolCall,
      ]);
    }
  }

  private emit(token: string, tool_calls?: ToolCall[]) {
    this.onToken?.({
      token,
      content: this.content || undefined,
      reasoning_content: this.reasoning || undefined,
      tool_calls,
    });
  }

  result(interrupted?: boolean): CompletionResult {
    const tool_calls = [...this.calls.values()].map(
      call =>
        ({
          id: call.id,
          type: 'function',
          function: {name: call.name, arguments: call.args || '{}'},
        }) as ToolCall,
    );
    return {
      text: this.content,
      content: this.content,
      reasoning_content: this.reasoning || undefined,
      tool_calls: tool_calls.length ? tool_calls : undefined,
      tokens_evaluated: this.tokensEvaluated,
      tokens_predicted: this.tokensPredicted,
      ...(this.finish === 'stop' && {stopped_eos: true}),
      ...(this.finish === 'length' && {stopped_limit: 1}),
      ...((interrupted || this.finish === 'blocked') && {interrupted: true}),
    };
  }
}

export interface StreamRunOptions {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  onToken?: (data: CompletionStreamData) => void;
  /** Folds one event in; throw to fail the turn. */
  onEvent: (event: any, turn: TurnAccumulator) => void;
  /** Plain-language message for a provider error code, when there is one. */
  describeError?: (status: number, body: any) => string | undefined;
}

/** One streamed turn from a provider that speaks its own event format. */
export function runEventStream(
  options: StreamRunOptions,
): Promise<CompletionResult> {
  const {signal} = options;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Completion aborted'));
      return;
    }
    const turn = new TurnAccumulator(options.onToken);
    const idleMs = resolveTimeout(options.timeoutMs, IDLE_TIMEOUT_MS);
    let idle: ReturnType<typeof setTimeout> | undefined;
    const fail = (error: unknown) => {
      clearTimeout(idle);
      stream?.close();
      reject(error);
    };
    const watch = () => {
      clearTimeout(idle);
      idle = setTimeout(
        () => fail(new Error('Idle timeout: no data received')),
        idleMs,
      );
    };
    const fold = (events: Iterable<object | 'done'>) => {
      try {
        for (const event of events) {
          if (event !== 'done') {
            options.onEvent(event, turn);
          }
        }
        return true;
      } catch (error) {
        fail(error);
        return false;
      }
    };
    // eslint-disable-next-line prefer-const
    let stream: ReturnType<typeof openEventStream> | undefined;
    stream = openEventStream(
      options.url,
      {
        method: 'POST',
        headers: options.headers,
        body: JSON.stringify(options.body),
        connectTimeoutMs: resolveTimeout(
          options.timeoutMs,
          CONNECTION_TIMEOUT_MS,
        ),
        signal,
      },
      {
        onOpen: watch,
        onEvents: events => {
          watch();
          fold(events);
        },
        onLoad: flushed => {
          clearTimeout(idle);
          if (!fold(flushed)) {
            return;
          }
          if (signal?.aborted) {
            resolve(turn.result(true));
          } else if (!turn.finish) {
            reject(new Error('The reply ended early. Try again.'));
          } else {
            resolve(turn.result());
          }
        },
        onHttpError: (status, text) => {
          let body: any;
          try {
            body = JSON.parse(text);
          } catch {
            body = undefined;
          }
          const detail: string | undefined = body?.error?.message;
          fail(
            new RemoteHttpError(
              options.describeError?.(status, body) ??
                `Server error: ${status}${detail ? ` — ${detail}` : ''}`,
              status,
              detail,
            ),
          );
        },
        onNetworkError: () =>
          fail(
            new Error(signal?.aborted ? 'Completion aborted' : 'Network error'),
          ),
        onConnectTimeout: () => fail(new Error('Connection timed out')),
        onAbort: () => {
          clearTimeout(idle);
          resolve(turn.result(true));
        },
      },
    );
  });
}

type Part = {type: string; text?: string; image_url?: {url?: string}};

export const textOf = (content: unknown): string =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? (content as Part[])
          .map(part => part.text ?? '')
          .filter(Boolean)
          .join('\n')
      : '';

export const partsOf = (content: unknown): Part[] =>
  Array.isArray(content)
    ? (content as Part[])
    : typeof content === 'string' && content
      ? [{type: 'text', text: content}]
      : [];
