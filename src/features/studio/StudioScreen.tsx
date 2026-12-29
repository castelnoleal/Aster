import React, {useContext, useState} from 'react';
import {Alert, Linking, ScrollView, View} from 'react-native';
import {Text} from 'react-native-paper';
import {WebView} from 'react-native-webview';
import {observer} from 'mobx-react';
import {useNavigation} from '@react-navigation/native';
import {Button} from '../../components/AsterButton';
import {PageTitle} from '../../components/PageTitle';
import {Panel} from '../../components/Panel';
import {TextInput} from '../../components';
import {connectionsStore, chatSessionStore, projectStore} from '../../store';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';
import {useTheme} from '../../hooks';
import {
  createPrivateStudioRepo,
  proposePrivateStudioSite,
  type GitHubRepo,
} from '../../services/connections/github';
import {shareText} from '../forge/files';
import {starterWebsite, privateDeploymentConfig, validRepoName} from './core';

export const StudioScreen = observer(() => {
  const {studio: c} = useContext(L10nContext);
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [html, setHtml] = useState('');
  const [preview, setPreview] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [repo, setRepo] = useState<GitHubRepo>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pull, setPull] = useState('');
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await f();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : c.failed);
    } finally {
      setBusy(false);
    }
  };
  const btn = (label: string, f: () => Promise<void>, disabled = false) => (
    <Button mode="outlined" disabled={busy || disabled} onPress={() => run(f)}>
      {label}
    </Button>
  );
  const confirm = (
    title: string,
    detail: string,
    action: () => Promise<void>,
  ) =>
    Alert.alert(title, detail, [
      {text: c.cancel},
      {
        text: c.confirm,
        onPress: () => {
          run(action).catch(() => {});
        },
      },
    ]);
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
      <Panel title={c.website}>
        <TextInput label={c.name} value={name} onChangeText={setName} />
        <TextInput
          label={c.description}
          value={description}
          onChangeText={setDescription}
          multiline
        />
        {btn(c.generate, async () => {
          setHtml(starterWebsite(name, description));
          setPreview(false);
        })}
        {btn(c.ask, async () => {
          const project = await projectStore.save({
            name: (name || c.title).slice(0, 60),
            notes: (
              'Create a standalone HTML website for: ' +
              name +
              '\n' +
              description +
              '\nReturn the complete HTML for review.'
            ).slice(0, 1600),
            recall: false,
          });
          chatSessionStore.startProjectChat(project.id);
          navigation.navigate(ROUTES.CHAT);
        })}
        <Text>{c.aiNote}</Text>
        <TextInput
          label={c.html}
          value={html}
          onChangeText={v => {
            setHtml(v);
            setPreview(false);
          }}
          multiline
        />
        {btn(c.preview, async () => setPreview(v => !v), !html.trim())}
        {preview && (
          <View style={{height: 320}}>
            <WebView
              source={{
                html:
                  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">' +
                  html,
              }}
              javaScriptEnabled={false}
              domStorageEnabled={false}
              allowFileAccess={false}
              allowUniversalAccessFromFileURLs={false}
              mixedContentMode="never"
              originWhitelist={['about:blank']}
              onShouldStartLoadWithRequest={r => r.url === 'about:blank'}
            />
          </View>
        )}
        {btn(
          c.export,
          () => shareText('index.html', html, 'text/html'),
          !html.trim(),
        )}
      </Panel>
      <Panel title={c.github} note={c.githubNote}>
        <Text>{connectionsStore.gitHubLogin || c.notConnected}</Text>
        {btn(c.connect, async () => navigation.navigate(ROUTES.CONNECTIONS))}
        {btn(
          c.refresh,
          () => connectionsStore.loadGitHubRepos(),
          !connectionsStore.gitHubLogin,
        )}
        {connectionsStore.gitHubRepos.map(r => (
          <Button
            key={r.fullName}
            disabled={busy}
            mode={repo?.fullName === r.fullName ? 'contained' : 'text'}
            onPress={() => setRepo(r)}>
            {r.fullName}
          </Button>
        ))}
        <TextInput
          label={c.repoName}
          value={repoName}
          onChangeText={setRepoName}
          autoCapitalize="none"
        />
        <Button
          mode="outlined"
          disabled={
            busy || !connectionsStore.gitHubLogin || !validRepoName(repoName)
          }
          onPress={() =>
            confirm(
              c.createRepo,
              c.createNotice + '\n' + repoName,
              async () => {
                const created = await createPrivateStudioRepo(repoName);
                setRepo(created);
                setMessage(created.fullName);
              },
            )
          }>
          {c.createRepo}
        </Button>
        <Text>{repo?.fullName || c.selectRepo}</Text>
        <Button
          mode="contained"
          disabled={busy || !repo || !html.trim()}
          onPress={() => {
            const target = repo;
            const source = html;
            if (target) {
              confirm(
                c.propose,
                c.sendNotice + '\n' + target.fullName,
                async () => {
                  const result = await proposePrivateStudioSite(target, source);
                  setPull(result.url);
                },
              );
            }
          }}>
          {c.propose}
        </Button>
        {pull
          ? btn(c.openPR, async () => {
              await Linking.openURL(pull);
            })
          : null}
      </Panel>
      <Panel title={c.deploy} note={c.deployNote}>
        {btn(c.config, () =>
          shareText('Caddyfile', privateDeploymentConfig(), 'text/plain'),
        )}
        <Text>{c.configNote}</Text>
        {btn(c.instapped, async () => navigation.navigate(ROUTES.CONNECTIONS))}
      </Panel>
      <Text accessibilityLiveRegion="polite">{busy ? c.working : message}</Text>
    </ScrollView>
  );
});
