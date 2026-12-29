import React, {useEffect, useState, useContext, useRef, useMemo} from 'react';
import {Alert, AppState, ScrollView, View} from 'react-native';
import {Text, ProgressBar} from 'react-native-paper';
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
import {
  exportModel,
  modelPassport,
  shareText,
  pickRankerArtifact,
} from './files';
import {
  EPOCHS,
  prepareRanker,
  resumeRanker,
  trainEpoch,
  finishRanker,
  currentCheckpoint,
  validArtifact,
  promoteRanker,
  rollbackRanker,
  importRanker,
} from './localLearning';
import {pauseReason, readTrainingSignals} from './trainingSafety';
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
  const inFlight = useRef(false);
  const pauseRequested = useRef(false);
  const [trainingRunning, setTrainingRunning] = useState(false);
  const [trainingMessage, setTrainingMessage] = useState('');
  const [testQuestion, setTestQuestion] = useState('');
  const [comparison, setComparison] = useState<
    | {
        original: Awaited<ReturnType<typeof answerOnPhone>>;
        adapted: Awaited<ReturnType<typeof answerOnPhone>>;
      }
    | undefined
  >();

  const checkpoint = useMemo(() => currentCheckpoint(p), [p]);
  const candidate = useMemo(
    () =>
      validArtifact(p, p.ranker?.candidate) ? p.ranker?.candidate : undefined,
    [p],
  );
  const active = useMemo(
    () => (validArtifact(p, p.ranker?.active) ? p.ranker?.active : undefined),
    [p],
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') pauseRequested.current = true;
    });
    const unsubscribe = navigation.addListener('blur', () => {
      pauseRequested.current = true;
    });
    return () => {
      pauseRequested.current = true;
      subscription.remove();
      unsubscribe();
    };
  }, [navigation]);
  useEffect(() => {
    setTrainingMessage('');
    setComparison(undefined);
    setTestQuestion('');
  }, [p.id]);
  useEffect(() => {
    setComparison(undefined);
  }, [p]);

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
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setStatus('');
    try {
      await action();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : c.failed);
    } finally {
      inFlight.current = false;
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
  const trainOnPhone = async () => {
    if (!premium || !model) return;
    pauseRequested.current = false;
    setTrainingRunning(true);
    setTrainingMessage(c.trainingPreparing);
    try {
      const initialReason = pauseReason(await readTrainingSignals());
      if (initialReason) {
        setTrainingMessage(initialReason);
        return;
      }
      if (pauseRequested.current) {
        setTrainingMessage(c.trainingPaused);
        return;
      }
      // Allow the preparing state to paint before deriving the bounded dataset.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      if (pauseRequested.current) {
        setTrainingMessage(c.trainingPaused);
        return;
      }
      const data = prepareRanker(p);
      let job = resumeRanker(p, data, checkpoint);
      let next: Profile = {
        ...p,
        ranker: {...p.ranker, candidate: undefined, checkpoint: job},
      };
      await save(next);
      while (job.epoch < EPOCHS) {
        const reason = pauseRequested.current
          ? c.trainingPaused
          : pauseReason(await readTrainingSignals());
        if (reason || pauseRequested.current) {
          setTrainingMessage(reason || c.trainingPaused);
          return;
        }
        job = trainEpoch(job, data);
        next = {...next, ranker: {...next.ranker, checkpoint: job}};
        await save(next);
        setTrainingMessage(c.trainingEpoch + ' ' + job.epoch + '/' + EPOCHS);
        await new Promise<void>(resolve => setTimeout(resolve, 0));
      }
      const finalReason = pauseRequested.current
        ? c.trainingPaused
        : pauseReason(await readTrainingSignals());
      if (finalReason || pauseRequested.current) {
        setTrainingMessage(finalReason || c.trainingPaused);
        return;
      }
      const finished = finishRanker(job, data);
      await save({
        ...next,
        ranker: {...next.ranker, checkpoint: undefined, candidate: finished},
      });
      setTrainingMessage(c.trainingComplete);
    } catch (error) {
      setTrainingMessage(error instanceof Error ? error.message : c.failed);
      throw error;
    } finally {
      setTrainingRunning(false);
    }
  };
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
      <Panel title={c.localTrainer} note={c.localTrainerNote}>
        <Text>{active ? c.rankerActive : c.rankerOriginal}</Text>
        {!!p.ranker?.active && !active && <Text>{c.rankerStale}</Text>}
        {!!checkpoint && (
          <View>
            <Text>
              {c.trainingEpoch} {checkpoint.epoch}/{EPOCHS}
            </Text>
            <ProgressBar progress={checkpoint.epoch / EPOCHS} />
          </View>
        )}
        {btn(
          checkpoint ? c.resumeTraining : c.trainKnowledge,
          trainOnPhone,
          !premium ||
            !model ||
            !p.name.trim() ||
            !(p.knowledge.length || p.examples.length),
        )}
        {trainingRunning && (
          <Button
            mode="outlined"
            onPress={() => {
              pauseRequested.current = true;
              setTrainingMessage(c.pausingTraining);
            }}>
            {c.pauseTraining}
          </Button>
        )}
        {!!trainingMessage && (
          <Text accessibilityLiveRegion="polite">{trainingMessage}</Text>
        )}
        {!!checkpoint &&
          btn(
            c.discardTraining,
            () => save({...p, ranker: {...p.ranker, checkpoint: undefined}}),
            !premium,
          )}
        {candidate && (
          <View>
            <Text>{c.rankerReport}</Text>
            <Text>
              {c.trainingPairs}: {candidate.report.trainPairs} ·{' '}
              {c.heldOutChecks}: {candidate.report.heldOut}
            </Text>
            <Text>
              {c.trainingLoss}: {candidate.report.initialLoss.toFixed(4)} →{' '}
              {candidate.report.finalLoss.toFixed(4)}
            </Text>
            <Text>
              {c.rankMRR}: {(candidate.report.baselineMRR * 100).toFixed(1)}% →{' '}
              {(candidate.report.candidateMRR * 100).toFixed(1)}%
            </Text>
            <Text>
              {c.rankTop1}: {(candidate.report.baselineTop1 * 100).toFixed(1)}%
              → {(candidate.report.candidateTop1 * 100).toFixed(1)}%
            </Text>
            <Text>{c.syntheticWarning}</Text>
            {field(
              c.testQuestion,
              testQuestion,
              value => {
                setTestQuestion(value);
                setComparison(undefined);
              },
              true,
            )}
            {btn(
              c.compareAnswers,
              async () => {
                pauseRequested.current = false;
                setComparison(undefined);
                const reason = pauseReason(await readTrainingSignals());
                if (reason) throw new Error(reason);
                if (pauseRequested.current) throw new Error(c.trainingPaused);
                const original = await answerOnPhone(
                  {...p, ranker: undefined},
                  testQuestion,
                );
                const between = pauseReason(await readTrainingSignals());
                if (between || pauseRequested.current)
                  throw new Error(between || c.trainingPaused);
                const adapted = await answerOnPhone(
                  {...p, ranker: {active: candidate}},
                  testQuestion,
                );
                setComparison({original, adapted});
              },
              !premium || !model || !testQuestion.trim(),
            )}
            {comparison && (
              <View>
                <Text>{c.originalAnswer}</Text>
                <Text selectable>{comparison.original.answer}</Text>
                <Text>
                  {c.matchedSources}:{' '}
                  {comparison.original.sources.join(', ') || c.noMatches}
                </Text>
                <Text>{c.adaptedAnswer}</Text>
                <Text selectable>{comparison.adapted.answer}</Text>
                <Text>
                  {c.matchedSources}:{' '}
                  {comparison.adapted.sources.join(', ') || c.noMatches}
                </Text>
              </View>
            )}

            {btn(
              c.activateRanker,
              () => save(promoteRanker(p)),
              !premium ||
                candidate.report.candidateMRR < candidate.report.baselineMRR ||
                candidate.report.candidateTop1 < candidate.report.baselineTop1,
            )}
          </View>
        )}
        {active && btn(c.undoRanker, () => save(rollbackRanker(p)), !premium)}
        {(candidate || active) &&
          btn(
            c.exportRanker,
            () =>
              shareText(
                'aster-knowledge-adapter.json',
                JSON.stringify(candidate || active, null, 2),
              ),
            !premium,
          )}
        {btn(
          c.importRanker,
          async () => {
            const raw = await pickRankerArtifact();
            if (raw === undefined) return;
            const imported = importRanker(p, raw);
            await save({
              ...p,
              ranker: {...p.ranker, candidate: imported, checkpoint: undefined},
            });
            setTrainingMessage(c.trainingComplete);
          },
          !premium || !model || !p.name.trim(),
        )}
        <Text>{c.rankerFileNote}</Text>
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
