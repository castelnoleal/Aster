import {useCallback, useRef, useState} from 'react';
import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';

import {DocumentProblem, localCopy, readDocument} from '../services/documents';
import type {ChatFile, ComposerFile} from '../utils/chatFiles';
import {randId} from '../utils';

const ready = (content: ChatFile): ComposerFile => ({
  id: randId(),
  name: content.name,
  state: 'ready',
  content,
});

/** The documents waiting to go with the next message. */
export const useChatFiles = ({
  canSee,
  onPictures,
}: {
  /** The model in use can look at pictures. */
  canSee: boolean;
  onPictures: (uris: string[]) => void;
}) => {
  const [items, setItems] = useState<ComposerFile[]>([]);
  const gone = useRef(new Set<string>());

  const replace = useCallback(
    (files: ChatFile[]) => setItems(files.map(ready)),
    [],
  );
  const restore = useCallback(
    (files: ChatFile[]) =>
      setItems(current => [...files.map(ready), ...current]),
    [],
  );
  const remove = useCallback((id: string) => {
    gone.current.add(id);
    setItems(current => current.filter(file => file.id !== id));
  }, []);

  const pickFiles = useCallback(async () => {
    let chosen;
    try {
      chosen = await pick({type: [types.allFiles], allowMultiSelection: true});
    } catch (error) {
      if (
        !(
          isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED
        )
      ) {
        console.warn('The file picker did not open:', error);
      }
      return;
    }
    const waiting = chosen.slice(0, 5).map(file => ({
      file,
      id: randId(),
      name: file.name ?? 'file',
    }));
    setItems(current => [
      ...current,
      ...waiting.map(({id, name}) => ({id, name, state: 'reading' as const})),
    ]);
    // One at a time: a phone holds one large document comfortably, not five.
    for (const {file, id, name} of waiting) {
      if (gone.current.has(id)) {
        continue;
      }
      let result: ComposerFile;
      try {
        const document = {
          uri: file.uri,
          name,
          mime: file.type ?? undefined,
          size: file.size ?? undefined,
        };
        if (/^image\//.test(document.mime ?? '')) {
          if (!canSee) {
            throw new DocumentProblem('picture');
          }
          onPictures([await localCopy(document)]);
          setItems(current => current.filter(item => item.id !== id));
          continue;
        }
        const {pictures, ...content} = await readDocument(document, canSee);
        if (gone.current.has(id)) {
          continue;
        }
        if (pictures.length > 0) {
          // A scan has no words of its own: its pages go along as pictures.
          onPictures(pictures);
          setItems(current => current.filter(item => item.id !== id));
          continue;
        }
        result = {id, name, state: 'ready', content};
      } catch (error) {
        console.warn('Could not read a file:', error);
        result = {
          id,
          name,
          state: 'problem',
          problem: error instanceof DocumentProblem ? error.kind : 'failed',
        };
      }
      setItems(current =>
        current.map(item => (item.id === id ? result : item)),
      );
    }
  }, [canSee, onPictures]);

  return {items, pick: pickFiles, remove, replace, restore};
};
