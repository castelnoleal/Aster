import * as RNFS from '@dr.pogodin/react-native-fs';
import {keepLocalCopy} from '@react-native-documents/picker';

import {attachReader, readDocument, type ReadingJob} from '..';

jest.mock('@react-native-documents/picker', () => ({
  keepLocalCopy: jest.fn(),
}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  stat: jest.fn(),
  read: jest.fn(),
  writeFile: jest.fn().mockResolvedValue(undefined),
  unlink: jest.fn().mockResolvedValue(undefined),
}));

const fs = RNFS as unknown as Record<string, jest.Mock>;
const document = {uri: 'content://x/1', name: 'a/b.pdf'};
const answer = {kind: 'PDF', pages: 2, pictures: [], text: 'Hi', cut: false};

describe('reading a document', () => {
  let detach = () => {};
  const readWith = (take: (job: ReadingJob) => void) => {
    detach = attachReader(take);
  };
  beforeEach(() => {
    (keepLocalCopy as jest.Mock).mockResolvedValue([
      {status: 'success', localUri: 'file:///cache/a%20b.pdf'},
    ]);
    fs.stat.mockResolvedValue({size: 500000});
    fs.read.mockImplementation(async (_p, length) => `${length}`);
    fs.unlink.mockResolvedValue(undefined);
    fs.writeFile.mockResolvedValue(undefined);
  });
  afterEach(() => detach());

  it('hands the file over in pieces and removes the copy', async () => {
    const pieces: string[] = [];
    readWith(async job => {
      for (let index = 0; index < job.pieces; index++) {
        pieces.push(await job.piece(index));
      }
      job.done(answer);
    });
    await expect(readDocument(document)).resolves.toEqual({
      name: 'a/b.pdf',
      kind: 'PDF',
      size: 500000,
      pages: 2,
      text: 'Hi',
      cut: undefined,
      pictures: [],
    });
    expect(keepLocalCopy).toHaveBeenCalledWith(
      expect.objectContaining({
        files: [{uri: document.uri, fileName: 'a_b.pdf'}],
      }),
    );
    expect(pieces).toEqual(['393216', '106784']);
    expect(fs.unlink).toHaveBeenCalledWith('/cache/a b.pdf');
  });

  it('keeps the pages of a scan as pictures', async () => {
    readWith(job => job.done({...answer, text: '', pictures: ['AAAA']}));
    const {pictures} = await readDocument(document, true);
    expect(pictures).toEqual([
      expect.stringMatching(/^file:\/\/\/cache\/scan-/),
    ]);
    expect(fs.writeFile).toHaveBeenCalledWith(
      expect.any(String),
      'AAAA',
      'base64',
    );
  });

  it('gives the reason when it cannot be read', async () => {
    readWith(job => job.fail('locked'));
    await expect(readDocument(document)).rejects.toMatchObject({
      kind: 'locked',
    });
    expect(fs.unlink).toHaveBeenCalled();
  });

  it('refuses a file that is far too large before copying it', async () => {
    readWith(jest.fn());
    await expect(
      readDocument({...document, size: 60 * 1024 * 1024}),
    ).rejects.toMatchObject({kind: 'tooBig'});
    expect(keepLocalCopy).not.toHaveBeenCalled();
  });

  it('fails plainly when no reader is there', async () => {
    await expect(readDocument(document)).rejects.toMatchObject({
      kind: 'failed',
    });
  });
});
