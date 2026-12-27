import React, {useContext} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react-lite';
import {runInAction} from 'mobx';
import {Text} from 'react-native-paper';

import {Button} from '../../components/AsterButton';
import {Panel} from '../../components/Panel';
import {Tick} from '../../components/Tick';
import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {notices} from '../../services/notices';
import {palStore, uiStore} from '../../store';
import {L10nContext} from '../../utils';

/** New versions, and what Aster may say while it is closed. */
export const NoticesPanel: React.FC<{order: number}> = observer(({order}) => {
  const {colors} = useTheme();
  const copy = useContext(L10nContext).settingsPage.notices;
  if (Platform.OS !== 'android') {
    return null;
  }
  const familiar =
    palStore.pals.find(pal => pal.id === uiStore.lastFamiliarId)?.name ??
    'Vesper';
  const choices = [
    {
      key: 'noticeReplies',
      label: copy.replies,
      note: copy.repliesNote,
    },
    {
      key: 'noticeUpdates',
      label: copy.updates,
      note: copy.updatesNote,
    },
    {
      key: 'noticeEvening',
      label: t(copy.evening, {name: familiar}),
      note: copy.eveningNote,
    },
  ] as const;
  const quiet = {color: colors.onSurfaceVariant};
  const status = {
    idle: undefined,
    checking: copy.checking,
    latest: copy.latest,
    noStore: copy.noStore,
    available: copy.available,
    downloading: t(copy.downloading, {percent: String(notices.percent)}),
    ready: copy.ready,
    failed: copy.failed,
  }[notices.state];

  return (
    <Panel
      testID="settings-notices"
      icon="bell"
      order={order}
      title={copy.title}
      note={copy.note}>
      {choices.map(({key, label, note}) => (
        <View key={key} style={styles.row}>
          <Tick
            testID={`settings-${key}`}
            accessibilityLabel={label}
            value={uiStore[key]}
            onValueChange={async value => {
              runInAction(() => {
                uiStore[key] = value;
              });
              if (value && !notices.allowed) {
                await notices.ask();
              }
            }}
          />
          <View style={styles.words}>
            <Text style={styles.label}>{label}</Text>
            <Text style={[styles.note, quiet]}>{note}</Text>
          </View>
        </View>
      ))}
      {notices.allowed ? null : (
        <View style={styles.blocked}>
          <Text style={[styles.note, {color: colors.error}]}>
            {copy.blocked}
          </Text>
          <Button
            mode="outlined"
            style={styles.start}
            onPress={() => notices.openPhoneSettings()}>
            {copy.openSettings}
          </Button>
        </View>
      )}
      {status ? (
        <Text
          testID="settings-update-status"
          accessibilityLiveRegion="polite"
          style={[styles.note, quiet]}>
          {status}
        </Text>
      ) : null}
      <Button
        mode="outlined"
        testID="settings-check-update"
        style={styles.start}
        disabled={
          notices.state === 'checking' || notices.state === 'downloading'
        }
        onPress={() =>
          notices.state === 'ready'
            ? notices.finish()
            : notices.state === 'available'
              ? notices.update()
              : notices.check(true)
        }>
        {notices.state === 'ready'
          ? copy.restart
          : notices.state === 'available'
            ? copy.update
            : copy.check}
      </Button>
    </Panel>
  );
});

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 12, paddingVertical: 2},
  words: {flex: 1, gap: 2},
  label: {fontSize: 15, lineHeight: 23},
  note: {fontSize: 13, lineHeight: 19},
  blocked: {gap: 10},
  start: {alignSelf: 'flex-start'},
});
