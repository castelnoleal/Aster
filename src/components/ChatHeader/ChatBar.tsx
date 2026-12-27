import React, {useContext} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {chatSessionStore, palStore, projectStore} from '../../store';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';
import {HeaderRight} from '../HeaderRight';
import {Arrive, Press} from '../Motion';

/** Above an open chat: its folder, its title, and everything to do with it. */
export const ChatBar: React.FC = observer(() => {
  const {colors} = useTheme();
  const l10n = useContext(L10nContext);
  const navigation = useNavigation<NavigationProp<any>>();
  const chat = chatSessionStore.sessions.find(
    item => item.id === chatSessionStore.activeSessionId,
  );
  if (!chat) {
    return null;
  }
  const lead = palStore.pals.find(pal => pal.id === chat.activePalId)?.name;
  const folder =
    projectStore.find(chat.projectId)?.name ??
    (lead ? t(l10n.projects.folderOf, {name: lead}) : l10n.projects.allChats);
  return (
    <Arrive y={-6} style={[styles.bar, {borderBottomColor: colors.outline}]}>
      <Press
        testID="chat-folder"
        accessibilityRole="button"
        onPress={() => navigation.navigate(ROUTES.PROJECTS)}
        style={[
          styles.folder,
          {backgroundColor: colors.surface, borderColor: colors.outline},
        ]}>
        <Text numberOfLines={1} style={styles.folderName}>
          {folder}
        </Text>
      </Press>
      <Text
        testID="chat-title"
        numberOfLines={1}
        style={[styles.title, {color: colors.onSurfaceVariant}]}>
        {chat.title}
      </Text>
      <View>
        <HeaderRight />
      </View>
    </Arrive>
  );
});

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 15,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  folder: {
    minHeight: 40,
    maxWidth: '44%',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  folderName: {fontSize: 14, lineHeight: 20},
  title: {flex: 1, fontSize: 14, lineHeight: 20},
});
