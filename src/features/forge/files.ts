import * as RNFS from '@dr.pogodin/react-native-fs';
import Share from 'react-native-share';
import {
  pick,
  types,
  errorCodes,
  isErrorWithCode,
} from '@react-native-documents/picker';
import {localCopy} from '../../services/documents';
import {v4 as uuid} from 'uuid';
import {modelStore} from '../../store';
import type {Model} from '../../utils/types';
import {isModelFilePath} from '../../utils/pathGuard';

export function modelPassport(model: Model) {
  return {
    id: model.id,
    name: model.name,
    filename: model.filename,
    bytes: model.size,
    source: model.hfUrl || null,
    repository: model.hfModel?.id || null,
    revision: model.hfModel?.sha || null,
    sha256: model.hash || null,
    license:
      model.hfModel?.tags?.find(t => t.startsWith('license:')) || 'unverified',
    architecture: model.hfModel?.specs?.gguf?.architecture || null,
    ggufMetadata: model.ggufMetadata || null,
    note: 'Inference artifact; obtain and verify original trainable checkpoint and license separately.',
  };
}
export async function shareText(
  filename: string,
  content: string,
  type = 'application/json',
) {
  const dir = RNFS.CachesDirectoryPath + '/aster-export-' + uuid();
  await RNFS.mkdir(dir);
  const path = dir + '/' + filename;
  await RNFS.writeFile(path, content, 'utf8');
  // Cache stays available to Android's receiving app after the chooser returns.
  await Share.open({url: 'file://' + path, type, failOnCancel: false});
}
export async function exportModel(model: Model) {
  if (!model.isDownloaded || model.serverId) {
    throw new Error('Select a downloaded local model.');
  }
  const path = await modelStore.getModelFullPath(model);
  if (!isModelFilePath(path) || !(await RNFS.exists(path))) {
    throw new Error('Local model file not found.');
  }
  await Share.open({
    url: 'file://' + path,
    type: 'application/octet-stream',
    failOnCancel: false,
  });
}

/** Read a small explicitly selected JSON artifact; never fetch a URL. */
export async function pickRankerArtifact(): Promise<unknown | undefined> {
  let selected;
  try {
    [selected] = await pick({type: [types.allFiles]});
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED)
      return undefined;
    throw error;
  }
  if (!selected) return undefined;
  const name = selected.name || 'adapter.json';
  if (!name.toLowerCase().endsWith('.json') || (selected.size ?? 0) > 65536)
    throw new Error('Choose a Forge adapter JSON file under 64 KB.');
  const path = decodeURIComponent(
    (
      await localCopy({
        uri: selected.uri,
        name,
        size: selected.size ?? undefined,
      })
    ).replace('file://', ''),
  );
  try {
    const {size} = await RNFS.stat(path);
    if (size > 65536) throw new Error('Adapter file is too large.');
    return JSON.parse(await RNFS.readFile(path, 'utf8'));
  } finally {
    await RNFS.unlink(path).catch(() => {});
  }
}
