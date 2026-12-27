import React, {useContext} from 'react';
import {StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';
import {t} from '../../locales';
import {notices} from '../../services/notices';
import {L10nContext} from '../../utils';
import {AsterIcon} from '../AsterIcon';
import {Arrive, Press} from '../Motion';

/** Under the header while a new version is waiting, arriving or ready. */
export const UpdateRibbon: React.FC = observer(() => {
  const {colors} = useTheme();
  const copy = useContext(L10nContext).settingsPage.notices;
  const {state, percent} = notices;
  if (state !== 'available' && state !== 'downloading' && state !== 'ready') {
    return null;
  }
  const words = {
    available: [copy.available, copy.update],
    downloading: [t(copy.downloading, {percent: String(percent)}), ''],
    ready: [copy.ready, copy.restart],
  }[state];
  return (
    <Arrive
      y={-8}
      testID={`update-${state}`}
      style={[styles.ribbon, {backgroundColor: colors.secondaryContainer}]}>
      <AsterIcon name="update" size={17} color={colors.onSurface} />
      <Text accessibilityLiveRegion="polite" style={styles.words}>
        {words[0]}
      </Text>
      {words[1] ? (
        <Press
          testID="update-action"
          accessibilityRole="button"
          onPress={() =>
            state === 'ready' ? notices.finish() : notices.update()
          }
          style={[styles.action, {backgroundColor: colors.accent.rose}]}>
          <Text style={[styles.actionText, {color: colors.accent.onRose}]}>
            {words[1]}
          </Text>
        </Press>
      ) : null}
      {state === 'downloading' ? (
        <View
          style={[
            styles.bar,
            {width: `${percent}%`, backgroundColor: colors.accent.rose},
          ]}
        />
      ) : null}
    </Arrive>
  );
});

const styles = StyleSheet.create({
  ribbon: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  words: {flex: 1, fontSize: 14, lineHeight: 20},
  action: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 10,
    paddingHorizontal: 13,
  },
  actionText: {fontSize: 14, lineHeight: 20},
  bar: {position: 'absolute', left: 0, bottom: 0, height: 2},
});
