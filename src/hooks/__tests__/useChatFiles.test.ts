import {act, renderHook} from '@testing-library/react-native';
import {pick} from '@react-native-documents/picker';

import {localCopy, readDocument} from '../../services/documents';
import {useChatFiles} from '../useChatFiles';

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: {allFiles: '*/*'},
  errorCodes: {OPERATION_CANCELED: 'cancel'},
  isErrorWithCode: (error: any) => !!error?.code,
}));
jest.mock('../../services/documents', () => ({
  DocumentProblem: class extends Error {
    get kind() {
      return this.message;
    }
  },
  localCopy: jest.fn(),
  readDocument: jest.fn(),
}));

const picked = (name: string, type = 'application/pdf') => ({
  uri: `content://${name}`,
  name,
  type,
  size: 10,
});
const content = {name: 'a.pdf', kind: 'PDF', text: 'Words'};
const setup = (canSee = false) => {
  const onPictures = jest.fn();
  const {result} = renderHook(() => useChatFiles({canSee, onPictures}));
  return {result, onPictures};
};

describe('useChatFiles', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (pick as jest.Mock).mockResolvedValue([picked('a.pdf')]);
    (readDocument as jest.Mock).mockResolvedValue({...content, pictures: []});
    (localCopy as jest.Mock).mockResolvedValue('file:///cache/a.png');
  });

  it('reads a picked file and lets it be removed', async () => {
    const {result} = setup();
    await act(() => result.current.pick());
    expect(result.current.items).toEqual([
      expect.objectContaining({state: 'ready', content}),
    ]);
    act(() => result.current.remove(result.current.items[0].id));
    expect(result.current.items).toEqual([]);
  });

  it('keeps the reason beside a file it could not read', async () => {
    const {DocumentProblem} = jest.requireMock('../../services/documents');
    (readDocument as jest.Mock).mockRejectedValue(
      new DocumentProblem('locked'),
    );
    const {result} = setup();
    await act(() => result.current.pick());
    expect(result.current.items[0]).toMatchObject({
      state: 'problem',
      problem: 'locked',
    });
  });

  it('is silent when the picker is closed', async () => {
    (pick as jest.Mock).mockRejectedValue({code: 'cancel'});
    const {result} = setup();
    await act(() => result.current.pick());
    expect(result.current.items).toEqual([]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('sends pictures to the picture row, when the model can see', async () => {
    (pick as jest.Mock).mockResolvedValue([picked('a.png', 'image/png')]);
    const seeing = setup(true);
    await act(() => seeing.result.current.pick());
    expect(seeing.onPictures).toHaveBeenCalledWith(['file:///cache/a.png']);
    expect(seeing.result.current.items).toEqual([]);

    const blind = setup(false);
    await act(() => blind.result.current.pick());
    expect(blind.result.current.items[0]).toMatchObject({problem: 'picture'});
  });

  it('turns the pages of a scan into pictures', async () => {
    (readDocument as jest.Mock).mockResolvedValue({
      ...content,
      text: '',
      pictures: ['file:///p1.jpg'],
    });
    const {result, onPictures} = setup(true);
    await act(() => result.current.pick());
    expect(readDocument).toHaveBeenCalledWith(expect.anything(), true);
    expect(onPictures).toHaveBeenCalledWith(['file:///p1.jpg']);
    expect(result.current.items).toEqual([]);
  });

  it('puts files back for an edited or unsent message', () => {
    const {result} = setup();
    act(() => result.current.replace([content]));
    expect(result.current.items).toHaveLength(1);
    act(() => result.current.restore([{...content, name: 'b.pdf'}]));
    expect(result.current.items.map(item => item.name)).toEqual([
      'b.pdf',
      'a.pdf',
    ]);
  });
});
