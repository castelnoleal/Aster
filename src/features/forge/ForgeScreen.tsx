import React, {useEffect, useState, useContext} from 'react';
import {Alert, ScrollView, View} from 'react-native';
import {Text} from 'react-native-paper';
import {observer} from 'mobx-react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {v4 as uuid} from 'uuid';
import {useNavigation} from '@react-navigation/native';
import {Button} from '../../components/AsterButton';
import {PageTitle} from '../../components/PageTitle';
import {Panel} from '../../components/Panel';
import {TextInput} from '../../components';
import {modelStore, projectStore, chatSessionStore} from '../../store';
import {
  pick,
  types,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import {readDocument} from '../../services/documents';
import {
  listForgeKnowledgeFiles,
  readForgeKnowledgeFile,
  type ForgeRepoFile,
} from '../../services/connections/github';
import {addKnowledge} from './phone';
import {isPlusUnlocked, openPlus} from '../../services/plus/gate';
import {answerOnPhone} from './localAnswer';
import {ROUTES} from '../../utils/navigationConstants';
import {L10nContext} from '../../utils';
import {useTheme} from '../../hooks';
import type {Profile} from './core';
import {addExample, example, jsonl, projectNotes, trainingJob} from './core';
import {exportModel, modelPassport, shareText} from './files';
import {
  connectWorker,
  disconnectWorker,
  workerAddress,
  submitWorkerJob,
  workerJobStatus,
} from './remote';

const KEY = 'aster-forge-profiles-v1';
const fresh = (): Profile => ({
  id: uuid(),
  name: '',
  purpose: '',
  instructions: '',
  checkpoint: '',
  revision: '',
  modelId: '',
  knowledge: [],
  examples: [],
});
export const ForgeScreen = observer(() => {
  const {forge: c} = useContext(L10nContext);
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [p, setP] = useState<Profile>(fresh);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [worker, setWorker] = useState('');
  const [token, setToken] = useState('');
  const [jobId, setJobId] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [repository, setRepository] = useState('');
  const [listedRepo, setListedRepo] = useState('');
  const [repoFiles, setRepoFiles] = useState<ForgeRepoFile[]>([]);
  const [pickedPaths, setPickedPaths] = useState<string[]>([]);
  const [privateAnswer, setPrivateAnswer] = useState('');
  const [sources, setSources] = useState<string[]>([]);
  const [correction, setCorrection] = useState('');
  const [asked, setAsked] = useState('');
  const premium = isPlusUnlocked();
  useEffect(() => {
    setPrivateAnswer('');
    setSources([]);
    setAsked('');
    setCorrection('');
  }, [p.id]);
  useEffect(() => {
    workerAddress()
      .then(address => setWorker(address || ''))
      .catch(() => {});
  }, []);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(raw => {
        if (raw) {
          const saved = JSON.parse(raw) as Profile[];
          setProfiles(saved);
          if (saved[0]) {
            setP(saved[0]);
          }
        }
        setReady(true);
      })
      .catch(() => setStatus(c.loadError));
  }, [c.loadError]);
  const update = (changes: Partial<Profile>) =>
    setP(old => ({...old, ...changes}));
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setStatus('');
    try {
      await action();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : c.failed);
    } finally {
      setBusy(false);
    }
  };
  const save = async (next: Profile) => {
    if (!next.name.trim()) {
      throw new Error(c.nameRequired);
    }
    const all = [...profiles.filter(x => x.id !== next.id), next];
    await AsyncStorage.setItem(KEY, JSON.stringify(all));
    setProfiles(all);
    setP(next);
    setStatus(c.saved);
  };
  const models = modelStore.availableModels.filter(
    m => m.isDownloaded && !m.serverId && m.origin !== 'remote',
  );
  const model = models.find(m => m.id === p.modelId);
  const field = (
    label: string,
    value: string,
    onChangeText: (s: string) => void,
    multiline = false,
  ) => (
    <TextInput
      label={label}
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      disabled={busy}
    />
  );
  const btn = (
    label: string,
    action: () => Promise<void>,
    disabled = false,
  ) => (
    <Button
      mode="outlined"
      disabled={!ready || busy || disabled}
      onPress={() => run(action)}>
      {label}
    </Button>
  );
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 16,
        gap: 16,
        paddingBottom: 36,
        backgroundColor: theme.colors.background,
      }}>
      <PageTitle title={c.title} subtitle={c.subtitle} />
      <Panel title={c.profile}>
        {profiles.map(x => (
          <Button
            key={x.id}
            mode={x.id === p.id ? 'contained' : 'text'}
            disabled={busy}
            onPress={() => setP(x)}>
            {x.name}
          </Button>
        ))}
        <Button disabled={busy} onPress={() => setP(fresh())}>
          {c.newProfile}
        </Button>
        {field(c.name, p.name, name => update({name: name.slice(0, 60)}))}
        {field(c.purpose, p.purpose, purpose => update({purpose}), true)}
        {field(
          c.instructions,
          p.instructions,
          instructions => update({instructions}),
          true,
        )}
        {btn(c.save, () => save(p))}
        {btn(
          c.deleteProfile,
          async () => {
            Alert.alert(c.deleteProfile, c.deleteConfirm, [
              {text: c.cancel},
              {
                text: c.deleteProfile,
                style: 'destructive',
                onPress: () => {
                  run(async () => {
                    const all = profiles.filter(x => x.id !== p.id);
                    await AsyncStorage.setItem(KEY, JSON.stringify(all));
                    setProfiles(all);
                    setP(all[0] || fresh());
                  }).catch(() => {});
                },
              },
            ]);
          },
          !profiles.some(x => x.id === p.id),
        )}
      </Panel>
      <Panel title={c.models} note={c.phoneModelNote}>
        {models.length === 0 && (
          <Button onPress={() => navigation.navigate(ROUTES.MODELS)}>
            {c.downloadModel}
          </Button>
        )}
        {models.map(m => (
          <Button
            key={m.id}
            disabled={busy}
            mode={m.id === p.modelId ? 'contained' : 'outlined'}
            onPress={() => update({modelId: m.id})}>
            {m.name}
          </Button>
        ))}
        {model && advanced && (
          <View>
            <Text selectable>
              {JSON.stringify(modelPassport(model), null, 2)}
            </Text>
            {btn(c.exportModel, () => exportModel(model))}
            {btn(c.passport, () =>
              shareText(
                'model-passport.json',
                JSON.stringify(modelPassport(model), null, 2),
              ),
            )}
          </View>
        )}
      </Panel>
      <Panel title={c.phoneLearn} note={c.phoneLearnNote}>
        {!premium && (
          <View>
            <Text>{c.premiumRequired}</Text>
            <Button onPress={() => openPlus()}>{c.unlockPlus}</Button>
          </View>
        )}
        {btn(
          c.importDocuments,
          async () => {
            if (!premium) return;
            let files;
            try {
              files = await pick({
                type: [types.allFiles],
                allowMultiSelection: true,
              });
            } catch (error) {
              if (
                isErrorWithCode(error) &&
                error.code === errorCodes.OPERATION_CANCELED
              )
                return;
              throw error;
            }
            if (files.length > 5) throw new Error(c.fileBatchLimit);
            const documents = [];
            for (const f of files) {
              const content = await readDocument({
                uri: f.uri,
                name: f.name || 'Document',
                size: f.size ?? undefined,
                mime: f.type ?? undefined,
              });
              if (content.cut || !content.text?.trim())
                throw new Error(c.documentReadLimit + ' ' + content.name);
              documents.push({title: content.name, text: content.text});
            }
            await save(addKnowledge(p, documents));
          },
          !premium || !p.name.trim(),
        )}
        {field(c.documentTitle, title, setTitle)}
        {field(c.documentText, body, setBody, true)}
        {btn(
          c.addDocument,
          async () => {
            await save(addKnowledge(p, [{title, text: body}]));
            setTitle('');
            setBody('');
          },
          !premium || !p.name.trim(),
        )}
        <Text>{c.repositoryNote}</Text>
        {field(c.repository, repository, value => {
          setRepository(value);
          setRepoFiles([]);
          setPickedPaths([]);
          setListedRepo('');
        })}
        {btn(
          c.browseRepository,
          async () => {
            if (!premium) return;
            const repo = repository.trim();
            const files = await listForgeKnowledgeFiles(repo);
            setRepoFiles(files);
            setListedRepo(repo);
            setPickedPaths([]);
            if (!files.length) setStatus(c.noRepoFiles);
          },
          !premium || !repository.trim(),
        )}
        {repoFiles.map(file => (
          <Button
            key={file.path}
            disabled={busy || !premium}
            mode={pickedPaths.includes(file.path) ? 'contained' : 'outlined'}
            onPress={() =>
              setPickedPaths(old =>
                old.includes(file.path)
                  ? old.filter(path => path !== file.path)
                  : [...old, file.path],
              )
            }>
            {file.path}
          </Button>
        ))}
        {pickedPaths.length > 0 &&
          btn(
            c.importSelected,
            async () => {
              if (!premium || listedRepo !== repository.trim()) return;
              if (pickedPaths.length > 5) throw new Error(c.fileBatchLimit);
              const documents = [];
              for (const file of repoFiles.filter(f =>
                pickedPaths.includes(f.path),
              )) {
                documents.push(await readForgeKnowledgeFile(listedRepo, file));
              }
              await save(addKnowledge(p, documents));
              setPickedPaths([]);
            },
            !premium || !p.name.trim(),
          )}
        <Text>
          {p.knowledge.length} {c.sourcesSaved}
        </Text>
        {p.knowledge.map((k, i) => (
          <View key={i}>
            <Text>{k.title}</Text>
            {btn(c.remove, () =>
              save({...p, knowledge: p.knowledge.filter((_, j) => j !== i)}),
            )}
          </View>
        ))}
        {btn(
          c.createPhoneAI,
          async () => {
            await save(p);
            setStatus(c.phoneReady);
          },
          !premium ||
            !model ||
            !p.name.trim() ||
            !(p.knowledge.length || p.examples.length),
        )}
      </Panel>
      <Panel title={c.askPrivate} note={c.askPrivateNote}>
        {field(c.task, query, setQuery, true)}
        {btn(
          c.askPhone,
          async () => {
            if (!premium) return;
            setPrivateAnswer('');
            setSources([]);
            setAsked('');
            setCorrection('');
            const result = await answerOnPhone(p, query);
            setPrivateAnswer(result.answer);
            setSources(result.sources);
            setAsked(query);
          },
          !premium || !model || !p.name.trim() || !query.trim(),
        )}
        {!!privateAnswer && (
          <View>
            <Text selectable>{privateAnswer}</Text>
            <Text>
              {c.matchedSources}: {sources.join(', ') || c.noMatches}
            </Text>
            {field(c.correction, correction, setCorrection, true)}
            {btn(
              c.learnCorrection,
              async () => {
                const item = example(asked, correction, 'train');
                const next = {
                  ...p,
                  examples: p.examples.filter(
                    e =>
                      e.prompt.trim().toLowerCase() !==
                      item.prompt.toLowerCase(),
                  ),
                };
                if (
                  p.examples.some(
                    e =>
                      e.split === 'eval' &&
                      e.prompt.trim().toLowerCase() ===
                        item.prompt.toLowerCase(),
                  )
                )
                  throw new Error(c.evalConflict);
                await save(addExample(next, item));
                setCorrection('');
              },
              !premium || !correction.trim(),
            )}
          </View>
        )}
      </Panel>
      <Button mode="text" disabled={busy} onPress={() => setAdvanced(v => !v)}>
        {advanced ? c.hideAdvanced : c.showAdvanced}
      </Button>
      {advanced && (
        <>
          <Panel title={c.knowledge} note={c.knowledgeNote}>
            {field(c.documentTitle, title, setTitle)}
            {field(c.documentText, body, setBody, true)}
            {btn(c.addDocument, async () => {
              if (!title.trim() || !body.trim() || body.length > 30000) {
                throw new Error(c.documentError);
              }
              await save({
                ...p,
                knowledge: [
                  ...p.knowledge,
                  {title: title.trim(), text: body.trim()},
                ],
              });
              setTitle('');
              setBody('');
            })}
            {p.knowledge.map((k, i) => (
              <View key={i}>
                <Text>{k.title}</Text>
                {btn(c.remove, () =>
                  save({
                    ...p,
                    knowledge: p.knowledge.filter((_, j) => j !== i),
                  }),
                )}
              </View>
            ))}
            {field(c.task, query, setQuery)}
            {btn(c.openChat, async () => {
              const project = await projectStore.save({
                name: p.name || c.title,
                notes: projectNotes(p, query),
                recall: false,
              });
              chatSessionStore.startProjectChat(project.id);
              navigation.navigate(ROUTES.CHAT);
            })}
            <Text>{c.chatNote}</Text>
          </Panel>
          <Panel title={c.teaching} note={c.teachingNote}>
            {field(c.prompt, prompt, setPrompt, true)}
            {field(c.answer, answer, setAnswer, true)}
            {(['train', 'eval'] as const).map(split => (
              <View key={split}>
                {btn(split === 'train' ? c.addTrain : c.addEval, async () => {
                  await save(addExample(p, example(prompt, answer, split)));
                  setPrompt('');
                  setAnswer('');
                })}
              </View>
            ))}
            {p.examples.map((e, i) => (
              <View key={i}>
                <Text>
                  {e.split}: {e.prompt}
                </Text>
                <Text>{e.answer}</Text>
                {btn(c.remove, () =>
                  save({...p, examples: p.examples.filter((_, j) => i !== j)}),
                )}
              </View>
            ))}
            {btn(c.exportTrain, () =>
              shareText('train.jsonl', jsonl(p, 'train'), 'text/plain'),
            )}
            {btn(c.exportEval, () =>
              shareText('evaluation.jsonl', jsonl(p, 'eval'), 'text/plain'),
            )}
          </Panel>
          <Panel title={c.training} note={c.trainingNote}>
            {field(c.checkpoint, p.checkpoint, checkpoint =>
              update({checkpoint}),
            )}
            {field(c.revision, p.revision, revision => update({revision}))}
            {btn(c.exportJob, () =>
              shareText(
                'forge-job.json',
                JSON.stringify(trainingJob(p), null, 2),
              ),
            )}
            {btn(c.exportProfile, () =>
              shareText(
                'aster-profile.json',
                JSON.stringify({schema: 1, profile: p}, null, 2),
              ),
            )}
          </Panel>
          <Panel title={c.worker} note={c.workerNotice}>
            {field(c.workerUrl, worker, setWorker)}
            <TextInput
              label={c.workerToken}
              value={token}
              onChangeText={setToken}
              secureTextEntry
              autoComplete="off"
              autoCapitalize="none"
            />
            {btn(c.connectWorker, async () => {
              await connectWorker(worker, token);
              setToken('');
              setStatus(c.connected);
            })}
            {btn(c.disconnectWorker, async () => {
              await disconnectWorker();
              setToken('');
              setWorker('');
            })}
            <Button
              mode="outlined"
              disabled={busy || !ready}
              onPress={() => {
                const profile = p;
                Alert.alert(c.submitJob, c.sendJob, [
                  {text: c.cancel},
                  {
                    text: c.continue,
                    onPress: () => {
                      run(async () => {
                        const id = await submitWorkerJob(profile);
                        setJobId(id);
                        setStatus(c.queued + ' ' + id);
                      }).catch(() => {});
                    },
                  },
                ]);
              }}>
              {c.submitJob}
            </Button>
            {field(c.jobId, jobId, setJobId)}
            {btn(
              c.jobStatus,
              async () => setStatus(await workerJobStatus(jobId)),
              !jobId,
            )}
          </Panel>
        </>
      )}
      <Text accessibilityLiveRegion="polite">{busy ? c.working : status}</Text>
    </ScrollView>
  );
});
