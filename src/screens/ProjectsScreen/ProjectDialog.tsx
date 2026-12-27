import React, {useContext, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Checkbox, Text} from 'react-native-paper';
import {Button} from '../../components/AsterButton';

import {Dialog, TextInput} from '../../components';
import {useTheme} from '../../hooks';
import type {ProjectData} from '../../repositories/ProjectRepository';
import {chatSessionStore, palStore, projectStore} from '../../store';
import {L10nContext} from '../../utils';
import {MAX_PROJECT_NAME, MAX_PROJECT_NOTES} from '../../utils/projectContext';

import {ChoiceList} from './ChoiceList';

interface ProjectDialogProps {
  project?: ProjectData;
  onClose: () => void;
  /** Called with the project to show, or undefined after a delete. */
  onSaved: (id?: string) => void;
}

export const ProjectDialog: React.FC<ProjectDialogProps> = observer(
  ({project, onClose, onSaved}) => {
    const theme = useTheme();
    const l10n = useContext(L10nContext);
    const copy = l10n.projects;
    const [name, setName] = useState(project?.name ?? '');
    const [owner, setOwner] = useState(
      (project ? project.ownerPalId : chatSessionStore.activePalId) ?? '',
    );
    const [notes, setNotes] = useState(project?.notes ?? '');
    const [recall, setRecall] = useState(project?.recall ?? false);
    const [saving, setSaving] = useState(false);

    const run = async (action: () => Promise<string | undefined>) => {
      setSaving(true);
      try {
        onSaved(await action());
      } catch (error) {
        console.error('Project change failed:', error);
        setSaving(false);
        Alert.alert(l10n.common.error, copy.saveError);
      }
    };
    const save = () =>
      run(async () => {
        const input = {
          name: name.trim(),
          ownerPalId: owner || undefined,
          notes: notes.trim(),
          recall,
        };
        return (await projectStore.save(input, project?.id)).id;
      });
    const confirmDelete = () =>
      Alert.alert(copy.delete, copy.deleteMessage, [
        {text: l10n.common.cancel, style: 'cancel'},
        {
          text: l10n.common.delete,
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await projectStore.remove(project!.id);
              return undefined;
            }),
        },
      ]);

    return (
      <Dialog
        visible
        scrollable
        avoidKeyboard
        testID="project-dialog"
        title={project ? copy.settings : copy.newProject}
        onDismiss={onClose}
        actions={[
          {label: l10n.common.cancel, onPress: onClose},
          {
            label: project ? copy.save : copy.create,
            testID: 'project-save',
            mode: 'contained',
            loading: saving,
            disabled: saving || !name.trim(),
            onPress: save,
          },
        ]}>
        <View style={styles.form}>
          <TextInput
            testID="project-name"
            label={copy.name}
            showDivider
            defaultValue={name}
            maxLength={MAX_PROJECT_NAME}
            onChangeText={setName}
          />
          <TextInput
            testID="project-notes"
            label={copy.notes}
            showDivider
            multiline
            numberOfLines={4}
            defaultValue={notes}
            maxLength={MAX_PROJECT_NOTES}
            placeholder={copy.notesPlaceholder}
            onChangeText={setNotes}
          />
          <Checkbox.Item
            testID="project-recall"
            label={copy.recall}
            labelVariant="bodyMedium"
            status={recall ? 'checked' : 'unchecked'}
            style={styles.flush}
            onPress={() => setRecall(!recall)}
          />
          <Text
            variant="bodySmall"
            style={{color: theme.colors.onSurfaceVariant}}>
            {copy.notesHint}
          </Text>
          <Text variant="labelLarge">{copy.lead}</Text>
          <ChoiceList
            value={owner}
            onChange={setOwner}
            options={[
              {value: '', label: copy.noLead},
              ...palStore.pals.map(pal => ({value: pal.id, label: pal.name})),
            ]}
          />
          {project && (
            <Button
              testID="project-delete"
              textColor={theme.colors.error}
              disabled={saving}
              onPress={confirmDelete}>
              {copy.delete}
            </Button>
          )}
        </View>
      </Dialog>
    );
  },
);

const styles = StyleSheet.create({
  form: {gap: 12, paddingVertical: 12},
  flush: {paddingHorizontal: 0},
});
