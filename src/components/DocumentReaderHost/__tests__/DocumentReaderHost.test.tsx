import React from 'react';

import {act, render} from '../../../../jest/test-utils';
import {attachReader, type ReadingJob} from '../../../services/documents';
import {DocumentReaderHost} from '../DocumentReaderHost';

const mockInject = jest.fn();
const mockReload = jest.fn();
let mockProps: any;
jest.mock('react-native-webview', () => {
  const ReactActual = jest.requireActual('react');
  return {
    WebView: ReactActual.forwardRef((props: any, ref: any) => {
      mockProps = props;
      ReactActual.useImperativeHandle(ref, () => ({
        injectJavaScript: mockInject,
        reload: mockReload,
      }));
      return null;
    }),
  };
});
let mockTake: ((job: ReadingJob) => void) | undefined;
jest.mock('../../../services/documents', () => ({
  attachReader: jest.fn(take => {
    mockTake = take;
    return () => {
      mockTake = undefined;
    };
  }),
}));

const job = (over: Partial<ReadingJob> = {}): ReadingJob => ({
  id: '7',
  name: 'x"y.pdf',
  limit: 10,
  wantPictures: false,
  pieces: async function* () {
    yield 'AAA';
    yield 'BBB';
  },
  done: jest.fn(),
  fail: jest.fn(),
  ...over,
});
const say = (message: object) =>
  act(async () => {
    mockProps.onMessage({nativeEvent: {data: JSON.stringify(message)}});
  });

describe('DocumentReaderHost', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockProps = undefined;
  });
  afterEach(() => jest.useRealTimers());

  it('opens its page only for a document, and hands it over', async () => {
    render(<DocumentReaderHost />);
    expect(attachReader).toHaveBeenCalled();
    expect(mockProps).toBeUndefined();

    const reading = job();
    await act(async () => mockTake!(reading));
    expect(mockProps.source.uri).toMatch(/reader\/index\.html$/);
    expect(mockInject).not.toHaveBeenCalled();

    await say({ready: true});
    expect(mockInject.mock.calls.map(([script]) => script)).toEqual([
      'reader.begin();true;',
      'reader.chunk("AAA");true;',
      'reader.chunk("BBB");true;',
      'reader.finish("7","x\\"y.pdf",10,false);true;',
    ]);

    await say({id: 'other', text: 'no'});
    expect(reading.done).not.toHaveBeenCalled();
    await say({id: '7', text: 'words'});
    expect(reading.done).toHaveBeenCalledWith(
      expect.objectContaining({text: 'words'}),
    );
  });

  it('allows only its own page to load', async () => {
    render(<DocumentReaderHost />);
    await act(async () => mockTake!(job()));
    const allows = mockProps.onShouldStartLoadWithRequest;
    expect(allows({url: mockProps.source.uri})).toBe(true);
    expect(allows({url: 'https://example.com'})).toBe(false);
    expect(mockProps.allowUniversalAccessFromFileURLs).toBe(false);
  });

  it('passes on the reason a file cannot be read, then takes the next', async () => {
    render(<DocumentReaderHost />);
    const first = job();
    const second = job({id: '8'});
    await act(async () => {
      mockTake!(first);
      mockTake!(second);
    });
    await say({ready: true});
    await say({id: '7', problem: 'locked'});
    expect(first.fail).toHaveBeenCalledWith('locked');
    await say({id: '8', text: 'next'});
    expect(second.done).toHaveBeenCalled();
  });

  it('gives up on a document that never ends, and starts afresh', async () => {
    render(<DocumentReaderHost />);
    const stuck = job();
    await act(async () => mockTake!(stuck));
    await say({ready: true});
    await act(async () => {
      jest.advanceTimersByTime(90001);
    });
    expect(stuck.fail).toHaveBeenCalledWith('failed');
    expect(mockReload).toHaveBeenCalled();
  });

  it('survives its page being closed by the phone', async () => {
    render(<DocumentReaderHost />);
    const reading = job();
    await act(async () => mockTake!(reading));
    await say({ready: true});
    await act(async () => mockProps.onRenderProcessGone());
    expect(reading.fail).toHaveBeenCalledWith('failed');
  });
});
