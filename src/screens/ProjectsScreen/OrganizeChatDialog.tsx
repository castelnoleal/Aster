import React, {useContext, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {Dialog, TextInput} from '../../components';
import {
  chatSessionStore,
  projectStore,
  type SessionMetaData,
} from '../../store';
import {L10nContext} from '../../utils';

import {ChoiceList} from './ChoiceList';

interface OrganizeChatDialogProps {
  chat: SessionMetaData;
  onClose: () => void;
}

export const OrganizeChatDialog: React.FC<OrganizeChatDialogProps> = observer(
  ({chat, onClose}) => {
    const l10n = useContext(L10nContext);
    const copy = l10n.projects;
    const [title, setTitle] = useState(chat.title);
    const [folder, setFolder] = useState(chat.projectId ?? '');

    const save = async () => {
      if (title.trim() !== chat.title) {
        await chatSessionStore.updateSessionTitleBySessionId(
          chat.id,
          title.trim(),
        );
      }
      if (folder !== (chat.projectId ?? '')) {
        await chatSessionStore.setSessionProject(chat.id, folder || undefined);
      }
      onClose();
    };

    return (
      <Dialog
        visible
        scrollable
        avoidKeyboard
        testID="organize-chat-dialog"
        title={copy.organize}
        onDismiss={onClose}
        actions={[
          {label: l10n.common.cancel, onPress: onClose},
          {
            label: copy.save,
            testID: 'organize-save',
            mode: 'contained',
            disabled: !title.trim(),
            onPress: save,
          },
        ]}>
        <View style={styles.form}>
          <TextInput
            testID="organize-title"
            label={copy.chatTitle}
            showDivider
            defaultValue={title}
            maxLength={90}
            onChangeText={setTitle}
          />
          <Text variant="labelLarge">{copy.folder}</Text>
          <ChoiceList
            value={folder}
            onChange={setFolder}
            options={[
              {value: '', label: copy.unfiled},
              ...projectStore.projects.map(project => ({
                value: project.id,
                label: project.name,
              })),
            ]}
          />
        </View>
      </Dialog>
    );
  },
);

const styles = StyleSheet.create({
  form: {gap: 12, paddingVertical: 12},
});
