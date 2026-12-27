import {toResponsesBody, streamChatGptPlan} from '../chatgptPlan';
import {streamClaude, toClaudeBody} from '../claude';
import {openEventStream} from '../eventStream';

jest.mock('../eventStream', () => ({openEventStream: jest.fn()}));
jest.mock('../../services/connections/chatgpt', () => ({
  chatGptAccessToken: jest.fn(async () => 'plan-token'),
}));

const messages: any[] = [
  {role: 'system', content: 'Be kind.'},
  {role: 'assistant', content: 'Hello.'},
  {
    role: 'user',
    content: [
      {type: 'text', text: 'Look'},
      {type: 'image_url', image_url: {url: 'data:image/png;base64,AAA'}},
    ],
  },
  {
    role: 'assistant',
    content: '',
    tool_calls: [
      {
        id: 'c1',
        type: 'function',
        function: {name: 'add', arguments: '{"a":1}'},
      },
    ],
  },
  {role: 'tool', tool_call_id: 'c1', content: '2'},
  {role: 'user', content: 'Thanks'},
];
const params: any = {
  messages,
  model: 'm',
  samplers: {temperature: 0.7, top_p: 0.9, n_predict: -1},
  tools: [
    {type: 'function', function: {name: 'add', parameters: {type: 'object'}}},
  ],
};
const endpoint: any = {
  url: 'https://api.example.com/',
  apiKey: 'key',
  remoteModelId: 'm',
  serverType: 'Anthropic',
};

const play = (events: object[]) =>
  (openEventStream as jest.Mock).mockImplementation((_u, _o, handlers) => {
    Promise.resolve().then(() => {
      handlers.onOpen();
      handlers.onEvents(events);
      handlers.onLoad([]);
    });
    return {close: jest.fn()};
  });

const sent = () => (openEventStream as jest.Mock).mock.calls.at(-1);

describe('Claude', () => {
  it('writes the history in Anthropic form, with no samplers', () => {
    expect(toClaudeBody(params)).toEqual({
      model: 'm',
      max_tokens: 8192,
      stream: true,
      system: 'Be kind.',
      messages: [
        {
          role: 'user',
          content: [
            {type: 'text', text: 'Look'},
            {
              type: 'image',
              source: {type: 'base64', media_type: 'image/png', data: 'AAA'},
            },
          ],
        },
        {
          role: 'assistant',
          content: [{type: 'tool_use', id: 'c1', name: 'add', input: {a: 1}}],
        },
        {
          role: 'user',
          content: [
            {type: 'tool_result', tool_use_id: 'c1', content: '2'},
            {type: 'text', text: 'Thanks'},
          ],
        },
      ],
      tools: [
        {name: 'add', description: undefined, input_schema: {type: 'object'}},
      ],
    });
  });

  it('streams text, thinking and tool calls', async () => {
    play([
      {type: 'message_start', message: {usage: {input_tokens: 9}}},
      {
        type: 'content_block_start',
        index: 0,
        content_block: {type: 'thinking'},
      },
      {
        type: 'content_block_delta',
        index: 0,
        delta: {type: 'thinking_delta', thinking: 'hm'},
      },
      {
        type: 'content_block_delta',
        index: 1,
        delta: {type: 'text_delta', text: 'Hi '},
      },
      {
        type: 'content_block_delta',
        index: 1,
        delta: {type: 'text_delta', text: 'you'},
      },
      {
        type: 'content_block_start',
        index: 2,
        content_block: {type: 'tool_use', id: 't', name: 'add'},
      },
      {
        type: 'content_block_delta',
        index: 2,
        delta: {type: 'input_json_delta', partial_json: '{"a":'},
      },
      {
        type: 'content_block_delta',
        index: 2,
        delta: {type: 'input_json_delta', partial_json: '2}'},
      },
      {
        type: 'message_delta',
        delta: {stop_reason: 'tool_use'},
        usage: {output_tokens: 4},
      },
    ]);
    const onToken = jest.fn();
    const result = await streamClaude(params, endpoint, undefined, onToken);
    expect(result).toMatchObject({
      content: 'Hi you',
      reasoning_content: 'hm',
      stopped_eos: true,
      tokens_evaluated: 9,
      tokens_predicted: 4,
      tool_calls: [{id: 't', function: {name: 'add', arguments: '{"a":2}'}}],
    });
    expect(onToken.mock.calls[2][0].content).toBe('Hi you');
    expect(sent()[0]).toBe('https://api.example.com/v1/messages');
    expect(sent()[1].headers['x-api-key']).toBe('key');
  });

  it('fails a reply that stops without finishing', async () => {
    play([
      {
        type: 'content_block_delta',
        index: 0,
        delta: {type: 'text_delta', text: 'Hi'},
      },
    ]);
    await expect(streamClaude(params, endpoint)).rejects.toThrow('ended early');
  });
});

describe('ChatGPT plan', () => {
  it('sends only what the plan endpoint accepts', () => {
    const body: any = toResponsesBody(params);
    expect(body).toMatchObject({
      store: false,
      stream: true,
      instructions: 'Be kind.',
    });
    for (const key of ['temperature', 'top_p', 'max_output_tokens']) {
      expect(body).not.toHaveProperty(key);
    }
    expect(body.input).toEqual([
      {role: 'assistant', content: [{type: 'output_text', text: 'Hello.'}]},
      {
        role: 'user',
        content: [
          {type: 'input_text', text: 'Look'},
          {type: 'input_image', image_url: 'data:image/png;base64,AAA'},
        ],
      },
      {type: 'function_call', call_id: 'c1', name: 'add', arguments: '{"a":1}'},
      {type: 'function_call_output', call_id: 'c1', output: '2'},
      {role: 'user', content: [{type: 'input_text', text: 'Thanks'}]},
    ]);
  });

  it('uses the plan token and explains a used-up plan', async () => {
    play([
      {type: 'response.output_text.delta', delta: 'Hi'},
      {type: 'response.completed', response: {usage: {output_tokens: 1}}},
    ]);
    await expect(streamChatGptPlan(params, endpoint)).resolves.toMatchObject({
      content: 'Hi',
      stopped_eos: true,
    });
    expect(sent()[1].headers.Authorization).toBe('Bearer plan-token');

    play([
      {
        type: 'response.failed',
        response: {error: {code: 'subscription_sharing_usage_limit_exceeded'}},
      },
    ]);
    await expect(streamChatGptPlan(params, endpoint)).rejects.toThrow(
      'reached its limit',
    );
  });
});
