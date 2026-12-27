import React, {useContext, useEffect, useState} from 'react';
import {Alert, Linking, StyleSheet} from 'react-native';
import {observer} from 'mobx-react';
import {HelperText, Text} from 'react-native-paper';
import {Button} from '../AsterButton';

import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {
  cleanRepoPath,
  proposeGitHubChange,
} from '../../services/connections/github';
import {connectionsStore} from '../../store';
import {L10nContext} from '../../utils';
import {Sheet} from '../Sheet/Sheet';
import {TextInput} from '../TextInput';

import {draftFromMessage} from './draft';

/** Reviews one file before it goes to GitHub. Mounted per message. */
export const GitHubSendSheet: React.FC<{text: string; onClose: () => void}> =
  observer(({text, onClose}) => {
    const theme = useTheme();
    const l10n = useContext(L10nContext);
    const copy = l10n.connections;
    const repo = connectionsStore.gitHubRepo;
    const [draft] = useState(() => draftFromMessage(text));
    const [path, setPath] = useState(draft.path);
    const [content, setContent] = useState(draft.content);
    const [title, setTitle] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
      if (!repo) {
        Alert.alert(copy.send.title, copy.github.chooseFirst, [
          {text: l10n.common.ok, onPress: onClose},
        ]);
      }
      // Only the state on opening matters.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!repo) {
      return null;
    }

    const send = async () => {
      const clean = cleanRepoPath(path);
      if (!clean) {
        setError(copy.send.badPath);
        return;
      }
      setSending(true);
      setError('');
      try {
        const {url} = await proposeGitHubChange({
          repo,
          path: clean,
          content,
          title: title.trim(),
        });
        onClose();
        Alert.alert(copy.send.done, repo.fullName, [
          {text: copy.send.view, onPress: () => Linking.openURL(url)},
          {text: l10n.common.ok},
        ]);
      } catch (caught) {
        setError(t(copy.failed, {error: (caught as Error).message}));
        setSending(false);
      }
    };

    return (
      <Sheet
        isVisible
        title={copy.send.title}
        onClose={onClose}
        snapPoints={['85%']}>
        <Sheet.ScrollView contentContainerStyle={styles.body}>
          <Text variant="bodyMedium">
            {t(copy.send.to, {repo: repo.fullName})}
          </Text>
          <TextInput
            testID="github-send-path"
            label={copy.send.path}
            value={path}
            onChangeText={setPath}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            testID="github-send-title"
            label={copy.send.change}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            testID="github-send-content"
            multiline
            numberOfLines={10}
            value={content}
            onChangeText={setContent}
          />
          <Text
            variant="bodySmall"
            style={{color: theme.colors.onSurfaceVariant}}>
            {copy.send.replace}
          </Text>
          {error ? (
            <HelperText type="error" visible padding="none">
              {error}
            </HelperText>
          ) : null}
        </Sheet.ScrollView>
        <Sheet.Actions>
          <Button
            testID="github-send-submit"
            mode="contained"
            loading={sending}
            disabled={sending || !title.trim() || !content}
            onPress={send}>
            {copy.send.submit}
          </Button>
        </Sheet.Actions>
      </Sheet>
    );
  });

const styles = StyleSheet.create({
  body: {padding: 16, gap: 14, paddingBottom: 32},
});
