import React from 'react';
import {View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import AsterMark from '../../assets/aster-mark.svg';
import brand from '../../config/brand.json';
import {chatSessionStore, modelStore} from '../../store';

import {fontStyles} from '../../utils/theme';

import {styles} from './styles';

export const ChatHeaderTitle: React.FC = observer(() => {
  const activeSession = chatSessionStore.sessions.find(
    session => session.id === chatSessionStore.activeSessionId,
  );
  const details = [activeSession?.title, modelStore.activeModel?.name].filter(
    Boolean,
  );

  return (
    <View style={styles.row}>
      <AsterMark width={23} height={23} />
      <View style={styles.container}>
        <Text
          numberOfLines={1}
          style={[fontStyles.semibold, styles.title]}
          accessibilityRole="header"
          testID="chat-header-brand">
          {brand.shortName}
        </Text>
        {details.length > 0 && (
          <Text numberOfLines={1} variant="bodySmall">
            {details.join(' · ')}
          </Text>
        )}
      </View>
    </View>
  );
});
