import React, {useContext, useEffect, useState} from 'react';
import {FlatList, Pressable, StyleSheet, View} from 'react-native';
import {
  useNavigation,
  useRoute,
  type NavigationProp,
} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {IconButton, Text, TouchableRipple} from 'react-native-paper';
import {ChevronDownIcon} from '../../assets/icons';
import {Menu, TextInput} from '../../components';
import {Button} from '../../components/AsterButton';
import {AsterIcon} from '../../components/AsterIcon';
import {Arrive} from '../../components/Motion';
import {PageTitle} from '../../components/PageTitle';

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
  const [folderMenu, setFolderMenu] = useState(false);
  const [projectDialog, setProjectDialog] = useState(false);
  const [organizing, setOrganizing] = useState<SessionMetaData | null>(null);

  // The drawer can ask for one folder, or for a new project.
  const {folder: asked, create} =
    (useRoute().params as {folder?: string; create?: number} | undefined) ?? {};
  useEffect(() => {
    if (asked) {
      setFolder(asked === 'all' ? {kind: 'all'} : {kind: 'project', id: asked});
      setQuery('');
      navigation.setParams({folder: undefined});
    }
  }, [asked, navigation]);
  useEffect(() => {
    if (create) {
      setFolder({kind: 'all'});
      setProjectDialog(true);
      navigation.setParams({create: undefined});
    }
  }, [create, navigation]);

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

  const chooseFolder = (key: string, label: string, target: Folder) => (
    <Menu.Item
      key={key}
      testID={`project-folder-${key}`}
      label={label}
      onPress={() => {
        setFolder(target);
        setFolderMenu(false);
      }}
    />
  );
  const fieldLook = {
    backgroundColor: theme.colors.accent.field,
    borderColor: theme.colors.outline,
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
            <PageTitle title={copy.title} />
            <View>
              <Text
                accessibilityRole="header"
                style={[
                  styles.heading,
                  {
                    color: theme.colors.onBackground,
                    fontFamily: theme.typography.headlineH1.fontFamily,
                  },
                ]}>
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
                mode="outlined"
                testID="projects-new-chat"
                onPress={newChat}>
                {copy.newChat}
              </Button>
              <Button
                mode="contained-tonal"
                testID="projects-edit"
                onPress={() => setProjectDialog(true)}>
                {project ? copy.settings : copy.newProject}
              </Button>
            </View>
            <View style={styles.finder}>
              <View style={styles.folderField}>
                <Text variant="labelMedium">{copy.folder}</Text>
                <Menu
                  visible={folderMenu}
                  onDismiss={() => setFolderMenu(false)}
                  anchor={
                    <Pressable
                      testID="project-folder"
                      accessibilityRole="button"
                      accessibilityLabel={`${copy.folder}: ${heading}`}
                      onPress={() => setFolderMenu(true)}
                      style={[styles.folderButton, fieldLook]}>
                      <Text numberOfLines={1} style={styles.folderName}>
                        {heading}
                      </Text>
                      <ChevronDownIcon
                        width={18}
                        height={18}
                        stroke={theme.colors.onSurfaceVariant}
                      />
                    </Pressable>
                  }>
                  {[
                    chooseFolder('all', copy.allChats, {kind: 'all'}),
                    ...projectStore.projects.map(item =>
                      chooseFolder(item.id, item.name, {
                        kind: 'project',
                        id: item.id,
                      }),
                    ),
                    ...familiarFolders.map(pal =>
                      chooseFolder(pal.id, t(copy.folderOf, {name: pal.name}), {
                        kind: 'familiar',
                        id: pal.id,
                      }),
                    ),
                  ]}
                </Menu>
              </View>
              <View style={styles.searchField}>
                <Text variant="labelMedium">{copy.searchLabel}</Text>
                <TextInput
                  testID="projects-search"
                  value={query}
                  placeholder={copy.searchHint}
                  accessibilityLabel={copy.search}
                  onChangeText={setQuery}
                />
              </View>
            </View>
            {project?.notes ? (
              <View
                style={[
                  styles.notes,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.outline,
                  },
                ]}>
                <Text variant="labelMedium">{copy.notes}</Text>
                <Text variant="bodyMedium">{project.notes}</Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({item, index}) => (
          <Arrive
            delay={Math.min(index, 8) * 35}
            style={[styles.row, {borderBottomColor: theme.colors.outline}]}>
            <TouchableRipple
              style={styles.chat}
              testID={`project-chat-${item.id}`}
              accessibilityRole="button"
              onPress={() => openChat(item.id)}>
              <View>
                <Text numberOfLines={1} style={styles.chatTitle}>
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
              icon={() => (
                <AsterIcon
                  name="edit"
                  size={18}
                  color={theme.colors.onSurface}
                />
              )}
              testID={`project-organize-${item.id}`}
              accessibilityLabel={`${copy.organize}: ${item.title}`}
              onPress={() => setOrganizing(item)}
            />
          </Arrive>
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
  heading: {fontSize: 25, lineHeight: 33, letterSpacing: -0.4},
  finder: {flexDirection: 'row', gap: 12},
  folderField: {flex: 2, gap: 7},
  searchField: {flex: 3, gap: 7},
  folderButton: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  folderName: {flex: 1},
  notes: {borderWidth: 1, borderRadius: 12, padding: 12, gap: 6},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  chat: {flex: 1, paddingVertical: 13},
  chatTitle: {fontSize: 16, lineHeight: 23},
});
