import React, {useContext, useEffect, useState} from 'react';
import {FlatList, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {
  Button,
  Chip,
  IconButton,
  Searchbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';

import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {
  chatSessionStore,
  palStore,
  projectStore,
  type SessionMetaData,
} from '../../store';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';

import {OrganizeChatDialog} from './OrganizeChatDialog';
import {ProjectDialog} from './ProjectDialog';

type Folder =
  | {kind: 'all'}
  | {kind: 'project'; id: string}
  | {kind: 'familiar'; id: string};

const SEARCH_DELAY_MS = 250;

export const ProjectsScreen: React.FC = observer(() => {
  const theme = useTheme();
  const l10n = useContext(L10nContext);
  const copy = l10n.projects;
  const navigation = useNavigation<NavigationProp<any>>();
  const [folder, setFolder] = useState<Folder>({kind: 'all'});
  const [query, setQuery] = useState('');
  const [messageHits, setMessageHits] = useState<Set<string>>(new Set());
  const [projectDialog, setProjectDialog] = useState(false);
  const [organizing, setOrganizing] = useState<SessionMetaData | null>(null);

  const project =
    folder.kind === 'project' ? projectStore.find(folder.id) : undefined;
  const palName = (id?: string) => palStore.pals.find(p => p.id === id)?.name;
  // Chats outside any project are grouped under the familiar that led them.
  const familiarFolders = palStore.pals.filter(pal =>
    chatSessionStore.sessions.some(
      session => !session.projectId && session.activePalId === pal.id,
    ),
  );

  const needle = query.trim().toLocaleLowerCase();
  useEffect(() => {
    let current = true;
    setMessageHits(new Set());
    if (needle.length < 2) {
      return;
    }
    const timer = setTimeout(() => {
      projectStore
        .searchChats(needle)
        .then(hits => current && setMessageHits(hits))
        .catch(error => console.warn('Message search failed:', error));
    }, SEARCH_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [needle]);

  const chats = chatSessionStore.sessions
    .filter(session => {
      if (folder.kind === 'project' && session.projectId !== folder.id) {
        return false;
      }
      if (
        folder.kind === 'familiar' &&
        (session.projectId || session.activePalId !== folder.id)
      ) {
        return false;
      }
      return (
        !needle ||
        session.title.toLocaleLowerCase().includes(needle) ||
        messageHits.has(session.id)
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const openChat = async (id: string) => {
    await chatSessionStore.setActiveSession(id);
    navigation.navigate(ROUTES.CHAT);
  };
  const newChat = () => {
    chatSessionStore.startProjectChat(
      project?.id,
      folder.kind === 'familiar' ? folder.id : project?.ownerPalId,
    );
    navigation.navigate(ROUTES.CHAT);
  };

  const heading =
    folder.kind === 'all'
      ? copy.allChats
      : (project?.name ??
        t(copy.folderOf, {name: palName(folder.id) ?? copy.noLead}));
  const lead = palName(project?.ownerPalId);

  const folderChip = (key: string, label: string, target: Folder) => {
    const selected =
      folder.kind === target.kind &&
      (folder.kind === 'all' ||
        (target.kind !== 'all' && folder.id === target.id));
    return (
      <Chip
        key={key}
        testID={`project-folder-${key}`}
        selected={selected}
        showSelectedCheck={false}
        onPress={() => setFolder(target)}
        style={{
          backgroundColor: selected
            ? theme.colors.accent.rose
            : theme.colors.primaryContainer,
        }}
        textStyle={{
          color: selected
            ? theme.colors.accent.onRose
            : theme.colors.onPrimaryContainer,
        }}>
        {label}
      </Chip>
    );
  };

  return (
    <View style={[styles.page, {backgroundColor: theme.colors.background}]}>
      <FlatList
        data={chats}
        keyExtractor={chat => chat.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <Text
                variant="headlineMedium"
                accessibilityRole="header"
                style={{fontFamily: theme.typography.headlineH1.fontFamily}}>
                {heading}
              </Text>
              {folder.kind === 'all' || lead ? (
                <Text
                  variant="bodyMedium"
                  style={{color: theme.colors.onSurfaceVariant}}>
                  {lead ? t(copy.ledBy, {name: lead}) : copy.allSubtitle}
                </Text>
              ) : null}
            </View>
            <View style={styles.actions}>
              <Button
                mode="contained"
                testID="projects-new-chat"
                onPress={newChat}>
                {copy.newChat}
              </Button>
              <Button
                mode="outlined"
                testID="projects-edit"
                onPress={() => setProjectDialog(true)}>
                {project ? copy.settings : copy.newProject}
              </Button>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.folders}>
              {folderChip('all', copy.allChats, {kind: 'all'})}
              {projectStore.projects.map(item =>
                folderChip(item.id, item.name, {kind: 'project', id: item.id}),
              )}
              {familiarFolders.map(pal =>
                folderChip(pal.id, t(copy.folderOf, {name: pal.name}), {
                  kind: 'familiar',
                  id: pal.id,
                }),
              )}
            </ScrollView>
            <Searchbar
              testID="projects-search"
              value={query}
              placeholder={copy.search}
              onChangeText={setQuery}
              style={{backgroundColor: theme.colors.surface}}
            />
            {project?.notes ? (
              <View
                style={[
                  styles.notes,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.primaryContainer,
                  },
                ]}>
                <Text variant="labelMedium">{copy.notes}</Text>
                <Text variant="bodyMedium">{project.notes}</Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({item}) => (
          <View
            style={[
              styles.row,
              {borderBottomColor: theme.colors.primaryContainer},
            ]}>
            <TouchableRipple
              style={styles.chat}
              testID={`project-chat-${item.id}`}
              accessibilityRole="button"
              onPress={() => openChat(item.id)}>
              <View>
                <Text variant="titleSmall" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text
                  variant="bodySmall"
                  numberOfLines={1}
                  style={{color: theme.colors.onSurfaceVariant}}>
                  {[
                    projectStore.find(item.projectId)?.name ?? copy.unfiled,
                    palName(item.activePalId),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </TouchableRipple>
            <IconButton
              icon="pencil-outline"
              testID={`project-organize-${item.id}`}
              accessibilityLabel={`${copy.organize}: ${item.title}`}
              onPress={() => setOrganizing(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          <Text style={{color: theme.colors.onSurfaceVariant}}>
            {needle ? copy.noMatches : copy.emptyFolder}
          </Text>
        }
      />
      {projectDialog && (
        <ProjectDialog
          project={project}
          onClose={() => setProjectDialog(false)}
          onSaved={id => {
            setProjectDialog(false);
            setQuery('');
            setFolder(id ? {kind: 'project', id} : {kind: 'all'});
          }}
        />
      )}
      {organizing && (
        <OrganizeChatDialog
          chat={organizing}
          onClose={() => setOrganizing(null)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  page: {flex: 1},
  content: {padding: 16, paddingBottom: 32},
  header: {gap: 16, marginBottom: 12},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  folders: {gap: 8},
  notes: {borderWidth: 1, borderRadius: 12, padding: 12, gap: 6},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  chat: {flex: 1, paddingVertical: 12},
});
