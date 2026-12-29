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
    m => m.isDownloaded && !m.serverId,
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
      <Panel title={c.models} note={c.modelsNote}>
        {models.map(m => (
          <Button
            key={m.id}
            disabled={busy}
            mode={m.id === p.modelId ? 'contained' : 'outlined'}
            onPress={() => update({modelId: m.id})}>
            {m.name}
          </Button>
        ))}
        {model && (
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
              save({...p, knowledge: p.knowledge.filter((_, j) => j !== i)}),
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
        {field(c.checkpoint, p.checkpoint, checkpoint => update({checkpoint}))}
        {field(c.revision, p.revision, revision => update({revision}))}
        {btn(c.exportJob, () =>
          shareText('forge-job.json', JSON.stringify(trainingJob(p), null, 2)),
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
      <Text accessibilityLiveRegion="polite">{busy ? c.working : status}</Text>
    </ScrollView>
  );
});
