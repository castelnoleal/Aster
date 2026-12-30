import React, {useContext, useEffect, useState} from 'react';
import {Alert, Linking, StyleSheet, View} from 'react-native';

import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {KeyboardAwareScrollView} from 'react-native-keyboard-controller';
import {Chip, HelperText, Text} from 'react-native-paper';
import {RemoteModelSheet, TextInput} from '../../components';
import {Button} from '../../components/AsterButton';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {Panel, PanelRow} from '../../components/Panel';
import {PageTitle} from '../../components/PageTitle';
import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {
  cancelChatGptSignIn,
  CHATGPT_USAGE_URL,
  ChatGptError,
} from '../../services/connections/chatgpt';
import {GITHUB_TOKEN_URL} from '../../services/connections/github';
import {InstappedError} from '../../services/connections/instapped';
import {
  chatSessionStore,
  connectionsStore,
  modelStore,
  uiStore,
} from '../../store';
import type {KeyProvider} from '../../store/ConnectionsStore';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';
import type {ServerType} from '../../utils/serverTypes';
import type {Theme} from '../../utils/types';

const CLAUDE_BILLING_URL = 'https://claude.ai/settings/billing';
const CLAUDE_KEYS_URL = 'https://platform.claude.com/settings/keys';
const OPENAI_KEYS_URL = 'https://platform.openai.com/api-keys';

const open = (url: string) => {
  Linking.openURL(url).catch(() => {});
};

const useCopy = () => useContext(L10nContext).connections;

/** Runs one action at a time and shows what went wrong in the card itself. */
const useAction = () => {
  const copy = useCopy();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (
    action: () => Promise<void>,
    explain?: (error: unknown) => string | undefined,
  ) => {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (caught) {
      const own = explain?.(caught);
      setError(
        own ?? t(copy.failed, {error: (caught as Error).message || '?'}),
      );
      return false;
    } finally {
      setBusy(false);
    }
  };
  return {busy, error, run};
};

const ErrorLine: React.FC<{error: string}> = ({error}) =>
  error ? (
    <HelperText type="error" visible padding="none">
      {error}
    </HelperText>
  ) : null;

const SecretField: React.FC<{
  label: string;
  busy: boolean;
  onSubmit: (value: string) => Promise<boolean>;
  testID: string;
}> = ({label, busy, onSubmit, testID}) => {
  const styles = createStyles(useTheme());
  const copy = useCopy();
  const [value, setValue] = useState('');
  return (
    <>
      <TextInput
        testID={`${testID}-input`}
        label={label}
        value={value}
        onChangeText={setValue}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
      />
      <View style={styles.actions}>
        <Button
          mode="outlined"
          onPress={async () => setValue((await Clipboard.getString()).trim())}>
          {copy.paste}
        </Button>
        <Button
          testID={`${testID}-connect`}
          mode="contained"
          loading={busy}
          disabled={busy || !value.trim()}
          onPress={async () => {
            if (await onSubmit(value)) {
              setValue('');
            }
          }}>
          {copy.connect}
        </Button>
      </View>
    </>
  );
};

const ModelChoices: React.FC<{type: ServerType; company: string}> = observer(
  ({type, company}) => {
    const styles = createStyles(useTheme());
    const copy = useCopy();
    const server = connectionsStore.serverOf(type);
    if (!server) {
      return null;
    }
    return (
      <>
        <Text variant="labelLarge">{copy.models}</Text>
        <View style={styles.chips}>
          {connectionsStore.modelsOf(server).map(model => {
            const on = connectionsStore.isModelOn(server.id, model.id);
            return (
              <Chip
                key={model.id}
                testID={`connection-model-${model.id}`}
                mode="outlined"
                selected={on}
                showSelectedOverlay
                style={on ? styles.chipOn : undefined}
                onPress={() =>
                  connectionsStore.toggleModel(server.id, model.id)
                }>
                {model.id}
              </Chip>
            );
          })}
        </View>
        <Text variant="bodySmall" style={styles.muted}>
          {copy.modelsHint} {t(copy.online, {company})}
        </Text>
      </>
    );
  },
);

const AccountConnection: React.FC = observer(() => {
  const styles = createStyles(useTheme());
  const navigation = useNavigation<any>();
  const copy = useCopy();
  const own = copy.account;
  const {busy, error, run} = useAction();
  const [code, setCode] = useState('');
  const {account, accountExpired, accountRequest} = connectionsStore;

  useEffect(() => {
    connectionsStore.refreshAccount();
  }, []);

  const signIn = (
    <Button
      testID="account-sign-in"
      mode={account ? 'outlined' : 'contained'}
      disabled={busy}
      onPress={() => run(() => connectionsStore.beginAccount())}>
      {own.signIn}
    </Button>
  );

  return (
    <Panel title={own.title} testID="connection-account">
      {account ? (
        <>
          <Text variant="bodyLarge">{t(own.hello, {name: account.name})}</Text>
          {account.name && account.name !== uiStore.masterName ? (
            <Button
              mode="text"
              style={styles.start}
              onPress={() => uiStore.setMasterName(account.name)}>
              {t(own.useName, {name: account.name})}
            </Button>
          ) : null}
          <Text variant="labelLarge">{own.apps}</Text>
          {account.apps.length ? (
            account.apps.map(app => (
              <View key={app.id} style={styles.row}>
                <Text variant="bodyMedium" style={styles.grow}>
                  {app.name}
                </Text>
                <Button
                  compact
                  onPress={() =>
                    run(async () => {
                      const id = await connectionsStore.projectForApp(
                        app,
                        t(own.projectNotes, {name: app.name}),
                      );
                      chatSessionStore.startProjectChat(id);
                      navigation.navigate(ROUTES.CHAT);
                    })
                  }>
                  {own.openProject}
                </Button>
              </View>
            ))
          ) : (
            <Text variant="bodySmall" style={styles.muted}>
              {own.noApps}
            </Text>
          )}
          {accountExpired ? (
            <Text variant="bodySmall" style={styles.muted}>
              {own.expired}
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="bodyMedium" style={styles.muted}>
          {own.body}
        </Text>
      )}
      {!account || accountExpired || account.builderAccess !== 'write'
        ? signIn
        : null}
      {account && !accountExpired ? (
        <Text variant="bodySmall" style={styles.muted}>
          {account.builderAccess === 'write'
            ? own.builderWrite
            : account.builderAccess === 'read'
              ? own.builderRead
              : own.builderNotConnected}
        </Text>
      ) : null}
      {accountRequest ? (
        <>
          <Text variant="bodyMedium">
            {t(own.steps, {request: accountRequest})}
          </Text>
          <TextInput
            testID="account-code"
            label={own.code}
            value={code}
            onChangeText={setCode}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.actions}>
            <Button
              mode="outlined"
              onPress={async () => setCode(await Clipboard.getString())}>
              {copy.paste}
            </Button>
            <Button
              testID="account-connect"
              mode="contained"
              loading={busy}
              disabled={busy || !code.trim()}
              onPress={async () => {
                const done = await run(
                  () => connectionsStore.finishAccount(code),
                  caught =>
                    caught instanceof InstappedError && caught.kind !== 'failed'
                      ? own.wrongCode
                      : undefined,
                );
                if (done) {
                  setCode('');
                }
              }}>
              {copy.connect}
            </Button>
          </View>
        </>
      ) : null}
      <ErrorLine error={error} />
      {account ? (
        <Button
          mode="text"
          style={styles.start}
          onPress={() => connectionsStore.signOutAccount()}>
          {own.signOut}
        </Button>
      ) : null}
    </Panel>
  );
});

const ChatGptConnection: React.FC = observer(() => {
  const styles = createStyles(useTheme());
  const l10n = useContext(L10nContext);
  const copy = useCopy();
  const own = copy.chatgpt;
  const {busy, error, run} = useAction();
  const connected = !!connectionsStore.serverOf('ChatGPT');

  const connect = async () => {
    const done = await run(
      () => connectionsStore.connectChatGpt(),
      caught =>
        caught instanceof ChatGptError
          ? caught.kind === 'no_plan'
            ? own.noPlan
            : caught.kind === 'cancelled'
              ? ''
              : undefined
          : undefined,
    );
    if (
      done &&
      connectionsStore.serverOf('ChatGPT') &&
      !connectionsStore.chatGptWelcomed
    ) {
      connectionsStore.markChatGptWelcomed();
      Alert.alert(own.welcomeTitle, own.welcome, [
        {text: own.usage, onPress: () => open(CHATGPT_USAGE_URL)},
        {text: l10n.common.ok},
      ]);
    }
  };

  return (
    <Panel title={own.title} badge={own.beta} testID="connection-chatgpt">
      {connected ? (
        <>
          {connectionsStore.chatGptEmail ? (
            <Text variant="bodyLarge">
              {t(own.connected, {email: connectionsStore.chatGptEmail})}
            </Text>
          ) : null}
          <ModelChoices type="ChatGPT" company="OpenAI" />
          <View style={styles.actions}>
            <Button mode="outlined" onPress={() => open(CHATGPT_USAGE_URL)}>
              {own.usage}
            </Button>
            <Button
              mode="text"
              onPress={() => connectionsStore.disconnectChatGpt()}>
              {copy.disconnect}
            </Button>
          </View>
        </>
      ) : (
        <>
          <Text variant="bodyMedium" style={styles.muted}>
            {own.body}
          </Text>
          <Button
            testID="chatgpt-connect"
            mode="contained"
            loading={busy}
            disabled={busy}
            onPress={connect}>
            {own.signIn}
          </Button>
          {busy ? (
            <View style={styles.row}>
              <Text variant="bodySmall" style={[styles.grow, styles.muted]}>
                {own.waiting}
              </Text>
              <Button compact onPress={() => cancelChatGptSignIn()}>
                {copy.cancel}
              </Button>
            </View>
          ) : null}
          <ErrorLine error={error} />
        </>
      )}
    </Panel>
  );
});

const KeyConnection: React.FC<{
  provider: KeyProvider;
  company: string;
  title: string;
  body: string;
  note?: string;
  label: string;
  links: {label: string; url: string}[];
}> = observer(({provider, company, title, body, note, label, links}) => {
  const styles = createStyles(useTheme());
  const copy = useCopy();
  const {busy, error, run} = useAction();
  const testID = `connection-${provider.toLowerCase()}`;
  return (
    <Panel title={title} testID={testID}>
      {connectionsStore.serverOf(provider) ? (
        <>
          <ModelChoices type={provider} company={company} />
          <Button
            mode="text"
            style={styles.start}
            onPress={() => connectionsStore.removeServer(provider)}>
            {copy.disconnect}
          </Button>
        </>
      ) : (
        <>
          <Text variant="bodyMedium" style={styles.muted}>
            {body}
          </Text>
          <View style={styles.actions}>
            {links.map(link => (
              <Button
                key={link.url}
                mode="outlined"
                onPress={() => open(link.url)}>
                {link.label}
              </Button>
            ))}
          </View>
          <SecretField
            testID={testID}
            label={label}
            busy={busy}
            onSubmit={value =>
              run(() => connectionsStore.connectKey(provider, value))
            }
          />
          <ErrorLine error={error} />
        </>
      )}
      {note ? (
        <Text variant="bodySmall" style={styles.muted}>
          {note}
        </Text>
      ) : null}
    </Panel>
  );
});

const GitHubConnection: React.FC = observer(() => {
  const styles = createStyles(useTheme());
  const copy = useCopy();
  const own = copy.github;
  const {busy, error, run} = useAction();
  const {gitHubLogin, gitHubRepo, gitHubRepos} = connectionsStore;

  useEffect(() => {
    if (gitHubLogin) {
      connectionsStore.loadGitHubRepos().catch(() => {});
    }
    // Reload once per visit; connecting loads them itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Panel title={own.title} testID="connection-github">
      <Text variant="bodyMedium" style={styles.muted}>
        {own.body}
      </Text>
      {gitHubLogin ? (
        <>
          <Text variant="bodyLarge">
            {t(own.connected, {login: gitHubLogin})}
          </Text>
          <Text variant="labelLarge">{own.repo}</Text>
          <View style={styles.chips}>
            {gitHubRepos.map(repo => {
              const on = repo.fullName === gitHubRepo?.fullName;
              return (
                <Chip
                  key={repo.fullName}
                  mode="outlined"
                  selected={on}
                  showSelectedOverlay
                  style={on ? styles.chipOn : undefined}
                  onPress={() => connectionsStore.chooseGitHubRepo(repo)}>
                  {repo.fullName}
                </Chip>
              );
            })}
          </View>
          {!gitHubRepos.length ? (
            <Text variant="bodySmall" style={styles.muted}>
              {gitHubRepo?.fullName ?? own.noRepos}
            </Text>
          ) : null}
          <Button
            mode="text"
            style={styles.start}
            onPress={() => connectionsStore.disconnectGitHub()}>
            {copy.disconnect}
          </Button>
        </>
      ) : (
        <>
          <Text variant="bodySmall" style={styles.muted}>
            {own.tokenHelp}
          </Text>
          <Button
            mode="outlined"
            style={styles.start}
            onPress={() => open(GITHUB_TOKEN_URL)}>
            {own.getToken}
          </Button>
          <SecretField
            testID="connection-github"
            label={own.token}
            busy={busy}
            onSubmit={value => run(() => connectionsStore.connectGitHub(value))}
          />
          <ErrorLine error={error} />
        </>
      )}
    </Panel>
  );
});

/** Models that live on this phone, and how fast it runs them. */
const OnThisPhone: React.FC = observer(() => {
  const l10n = useContext(L10nContext);
  const own = l10n.connections.phone;
  const navigation = useNavigation<any>();
  const ready = modelStore.availableModels.length;
  return (
    <Panel title={own.title} note={own.body} testID="connection-phone">
      <PanelRow
        testID="connection-models"
        icon="chip"
        label={own.models}
        value={t(own.ready, {count: String(ready)})}
        onPress={() => navigation.navigate(ROUTES.MODELS)}
      />
      <PanelRow
        testID="connection-benchmark"
        icon="chart"
        label={own.benchmark}
        value={own.benchmarkNote}
        onPress={() => navigation.navigate(ROUTES.BENCHMARK)}
      />
    </Panel>
  );
});

/** A server of one's own that speaks the usual chat protocol. */
const Endpoint: React.FC = () => {
  const own = useCopy().endpoint;
  const styles = createStyles(useTheme());
  const [adding, setAdding] = useState(false);
  return (
    <Panel
      kicker={own.kicker}
      title={own.title}
      note={own.body}
      testID="connection-endpoint">
      <Button
        mode="outlined"
        testID="connection-endpoint-add"
        style={styles.start}
        onPress={() => setAdding(true)}>
        {own.add}
      </Button>
      <RemoteModelSheet isVisible={adding} onDismiss={() => setAdding(false)} />
    </Panel>
  );
};

/** Optional services, each off until the user turns it on. */
export const ConnectionsScreen: React.FC = observer(() => {
  const theme = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const copy = useCopy();
  return (
    <KeyboardAwareScrollView
      testID="connections-screen"
      style={styles.screen}
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.page,
        {paddingBottom: insets.bottom + 24},
      ]}>
      <PageTitle title={copy.title} subtitle={copy.intro} />
      <OnThisPhone />
      <ChatGptConnection />
      <KeyConnection
        provider="Anthropic"
        company="Anthropic"
        title={copy.claude.title}
        body={copy.claude.body}
        note={copy.claude.pro}
        label={copy.claude.key}
        links={[
          {label: copy.claude.claim, url: CLAUDE_BILLING_URL},
          {label: copy.claude.getKey, url: CLAUDE_KEYS_URL},
        ]}
      />
      <KeyConnection
        provider="OpenAI"
        company="OpenAI"
        title={copy.openai.title}
        body={copy.openai.body}
        label={copy.openai.key}
        links={[{label: copy.openai.getKey, url: OPENAI_KEYS_URL}]}
      />
      <Endpoint />
      <AccountConnection />
      <GitHubConnection />
    </KeyboardAwareScrollView>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {flex: 1, backgroundColor: theme.colors.background},
    page: {padding: 16, gap: 15},
    muted: {color: theme.colors.onSurfaceVariant},
    actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
    chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
    chipOn: {
      backgroundColor: theme.colors.secondaryContainer,
      borderColor: theme.colors.accent.rose,
    },
    row: {flexDirection: 'row', alignItems: 'center', gap: 8},
    grow: {flex: 1},
    start: {alignSelf: 'flex-start'},
  });
