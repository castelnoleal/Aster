import * as RNFS from '@dr.pogodin/react-native-fs';
import {keepLocalCopy} from '@react-native-documents/picker';

import type {ChatFile, FileProblem} from '../../utils/chatFiles';

const MAX_BYTES = 50 * 1024 * 1024;
/** Characters kept from one document. */
export const MAX_CHARS = 200000;
const CHUNK = 3 * 128 * 1024;

export class DocumentProblem extends Error {
  constructor(public readonly kind: FileProblem) {
    super(kind);
  }
}

export interface PickedDocument {
  uri: string;
  name: string;
  mime?: string;
  size?: number;
}

export interface ReadResult extends ChatFile {
  /** Pages of a scan as JPEG files, for a model that can see. */
  pictures: string[];
}

interface Answer {
  kind: string;
  pages?: number;
  pictures: string[];
  text: string;
  cut: boolean;
}

/** One document waiting for the reader page. */
export interface ReadingJob {
  id: string;
  name: string;
  limit: number;
  wantPictures: boolean;
  /** How many pieces the document comes in, and each one as base64. */
  pieces: number;
  piece: (index: number) => Promise<string>;
  done: (answer: Answer) => void;
  fail: (kind: FileProblem) => void;
}

let host: ((job: ReadingJob) => void) | undefined;
let jobs = 0;

/** The hidden page registers here once the app is drawn. */
export const attachReader = (take: (job: ReadingJob) => void) => {
  host = take;
  return () => {
    if (host === take) {
      host = undefined;
    }
  };
};

const pathOf = (uri: string) => decodeURIComponent(uri.replace('file://', ''));

/** A copy inside the app's cache, since a picked file's address expires. */
export const localCopy = async ({uri, name}: PickedDocument) => {
  const [copy] = await keepLocalCopy({
    files: [{uri, fileName: name.replace(/[/\\]/g, '_')}],
    destination: 'cachesDirectory',
  });
  if (copy.status !== 'success') {
    throw new DocumentProblem('failed');
  }
  return copy.localUri;
};

/** Turns a picked document into words, entirely on this device. */
export const readDocument = async (
  document: PickedDocument,
  wantPictures = false,
): Promise<ReadResult> => {
  const take = host;
  if (!take) {
    throw new DocumentProblem('failed');
  }
  if ((document.size ?? 0) > MAX_BYTES) {
    throw new DocumentProblem('tooBig');
  }
  const copy = pathOf(await localCopy(document));
  try {
    const {size} = await RNFS.stat(copy);
    if (size > MAX_BYTES) {
      throw new DocumentProblem('tooBig');
    }
    const answer = await new Promise<Answer>((resolve, reject) => {
      take({
        id: String(++jobs),
        name: document.name,
        limit: MAX_CHARS,
        wantPictures,
        pieces: Math.ceil(size / CHUNK),
        piece: index =>
          RNFS.read(
            copy,
            Math.min(CHUNK, size - index * CHUNK),
            index * CHUNK,
            'base64',
          ),
        done: resolve,
        fail: kind => reject(new DocumentProblem(kind)),
      });
    });
    const pictures: string[] = [];
    for (const [index, data] of answer.pictures.entries()) {
      const path = `${RNFS.CachesDirectoryPath}/scan-${Date.now()}-${index}.jpg`;
      await RNFS.writeFile(path, data, 'base64');
      pictures.push(`file://${path}`);
    }
    return {
      name: document.name,
      kind: answer.kind,
      size,
      pages: answer.pages,
      text: answer.text,
      cut: answer.cut || undefined,
      pictures,
    };
  } finally {
    RNFS.unlink(copy).catch(() => {});
  }
};
