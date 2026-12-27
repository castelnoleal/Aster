import React, {useContext} from 'react';
import {Alert, StyleSheet, View} from 'react-native';

import {Button} from '../../components/AsterButton';
import {Panel} from '../../components/Panel';
import {t} from '../../locales';
import {chatSessionStore} from '../../store';
import {L10nContext} from '../../utils';
import {
  exportAllChatSessions,
  exportLegacyChatSessions,
} from '../../utils/exportUtils';
import {importChatSessions} from '../../utils/importUtils';

/** Copies of every conversation, out and back in. */
export const ArchivePanel: React.FC<{order: number}> = ({order}) => {
  const l10n = useContext(L10nContext);
  const copy = l10n.settingsPage.archive;
  const attempt = async (work: () => Promise<unknown>, trouble: string) => {
    try {
      await work();
    } catch (error) {
      console.warn('The chat archive failed:', error);
      Alert.alert(l10n.common.error, trouble);
    }
  };
  const bringBack = async () => {
    const count = await importChatSessions();
    if (count > 0) {
      await chatSessionStore.loadSessionList();
      Alert.alert(
        copy.title,
        t(l10n.settings.importSuccess, {count: String(count)}),
      );
    }
  };
  return (
    <Panel
      testID="settings-archive"
      icon="archive"
      order={order}
      title={copy.title}
      note={copy.note}>
      <View style={styles.buttons}>
        <Button
          mode="outlined"
          testID="archive-export"
          onPress={() => attempt(exportAllChatSessions, copy.exportFailed)}>
          {copy.export}
        </Button>
        <Button
          mode="outlined"
          testID="archive-import"
          onPress={() => attempt(bringBack, l10n.settings.importError)}>
          {copy.import}
        </Button>
        <Button
          mode="text"
          testID="archive-legacy"
          onPress={() => attempt(exportLegacyChatSessions, copy.exportFailed)}>
          {copy.legacy}
        </Button>
      </View>
    </Panel>
  );
};

const styles = StyleSheet.create({
  buttons: {gap: 10},
});
