import React, {useContext} from 'react';
import {Linking, Pressable, StyleSheet} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks';
import {CHATGPT_USAGE_URL} from '../../services/connections/chatgpt';
import {modelStore, serverStore} from '../../store';
import {L10nContext} from '../../utils';

/** Says so beside the composer whenever a reply draws on the ChatGPT plan. */
export const PlanNotice: React.FC = observer(() => {
  const theme = useTheme();
  const copy = useContext(L10nContext).connections.chatgpt;
  const serverId = modelStore.activeModel?.serverId;
  const onPlan =
    !!serverId &&
    serverStore.servers.find(s => s.id === serverId)?.serverType === 'ChatGPT';
  if (!onPlan) {
    return null;
  }
  return (
    <Pressable
      testID="chatgpt-plan-notice"
      accessibilityRole="link"
      hitSlop={8}
      style={styles.root}
      onPress={() => Linking.openURL(CHATGPT_USAGE_URL).catch(() => {})}>
      <Text variant="labelSmall" style={{color: theme.colors.onSurfaceVariant}}>
        {copy.notice} ·{' '}
        <Text variant="labelSmall" style={{color: theme.colors.secondary}}>
          {copy.usage}
        </Text>
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: {alignSelf: 'center', paddingVertical: 4},
});
