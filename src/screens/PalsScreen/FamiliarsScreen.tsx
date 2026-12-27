import React, {useContext, useState} from 'react';
import {FlatList, StyleSheet, View, useWindowDimensions} from 'react-native';
import {Text} from 'react-native-paper';
import {TextInput} from '../../components';
import {PalHeaderRight} from '../../components/PalHeaderRight';
import {Arrive} from '../../components/Motion';
import {Panel} from '../../components/Panel';
import {Button} from '../../components/AsterButton';
import {PageTitle} from '../../components/PageTitle';
import {observer} from 'mobx-react-lite';
import {ENABLE_PALSHUB_INTEGRATION} from '@env';
import {
  ONBOARDING_PALS,
  type OnboardingPalDef,
} from '../../store/onboarding/onboardingPals';
import {useTheme} from '../../hooks';
import {L10nContext} from '../../utils';
import {palStore, type Pal} from '../../store';
import {PalSheet} from '../../components/PalsSheets';
import {
  createNewAssistantPal,
  createNewRoleplayPal,
  createNewVideoPal,
  preparePalForEditing,
} from '../../utils/pal-templates';
import {FamiliarEmblem} from '../../components/FamiliarEmblem';
import {inOrder} from '../../utils/familiars';
import {FamiliarTile} from './components';
import {PalsScreen as Catalog} from './PalsScreen';

export const FamiliarsScreen = observer(() => {
  const {colors} = useTheme();
  const copy = useContext(L10nContext).familiars;
  const [catalog, setCatalog] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Partial<Pal> | null>(null);
  const {width} = useWindowDimensions();
  // One large portrait on a phone, more side by side on a wide screen.
  const columns = Math.max(1, Math.floor((width - 16) / 316));
  const cardWidth = (width - 32 - 16 * (columns - 1)) / columns;
  const needle = query.trim().toLocaleLowerCase();
  const collection = inOrder(palStore.pals).filter(item =>
    (item.name + ' ' + (item.description || ''))
      .toLocaleLowerCase()
      .includes(needle),
  );
  // Aster's own familiars that were let go, ready to be called back.
  const missing = ONBOARDING_PALS.filter(
    def => !palStore.pals.some(pal => pal.name === def.name),
  );
  const summon = (def: OnboardingPalDef) => {
    const existing = palStore.pals.find(
      item => item.source === 'local' && item.name === def.name,
    );
    setDraft(
      existing
        ? preparePalForEditing(existing)
        : {
            ...createNewAssistantPal(),
            name: def.name,
            description: def.description,
            systemPrompt: def.systemPrompt,
            originalSystemPrompt: def.systemPrompt,
            color: def.color,
            completionSettings: def.completionSettings,
            greeting: def.greeting && {
              ...def.greeting,
              suggestedPrompts: [...def.greeting.suggestedPrompts],
            },
          },
    );
  };
  if (catalog) {
    return (
      <View style={styles.page}>
        <Button onPress={() => setCatalog(false)}>{copy.back}</Button>
        <Catalog />
      </View>
    );
  }
  return (
    <View style={[styles.page, {backgroundColor: colors.background}]}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        data={collection}
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        keyExtractor={item => item.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <PageTitle
              title={copy.title}
              subtitle={copy.subtitle}
              action={<PalHeaderRight />}
            />
            {missing.length > 0 && (
              <View style={styles.summon}>
                <Text variant="labelLarge" style={{color: colors.onSurface}}>
                  {copy.summon}
                </Text>
                <View style={styles.actions}>
                  {missing.map(def => (
                    <Button
                      compact
                      mode="outlined"
                      key={def.key}
                      icon={() => <FamiliarEmblem kind={def.key} size={20} />}
                      onPress={() => summon(def)}
                      accessibilityLabel={def.name + '. ' + def.description}>
                      {def.name}
                    </Button>
                  ))}
                </View>
              </View>
            )}
            {collection.length > 6 || needle ? (
              <TextInput
                testID="familiars-search"
                value={query}
                placeholder={copy.search}
                accessibilityLabel={copy.search}
                onChangeText={setQuery}
              />
            ) : null}
          </View>
        }
        renderItem={({item, index}) => (
          <Arrive
            y={18}
            duration={360}
            delay={Math.min(index, 4) * 70}
            style={{width: cardWidth}}>
            <FamiliarTile
              pal={item}
              onEdit={() => setDraft(preparePalForEditing(item))}
            />
          </Arrive>
        )}
        ListEmptyComponent={<Text>{copy.empty}</Text>}
        ListFooterComponent={
          <Panel title={copy.newTitle} note={copy.newNote} icon="plus">
            <View style={styles.actions}>
              <Button
                mode="outlined"
                testID="familiar-new-assistant"
                onPress={() => setDraft(createNewAssistantPal())}>
                {copy.assistant}
              </Button>
              <Button
                mode="outlined"
                testID="familiar-new-roleplay"
                onPress={() => setDraft(createNewRoleplayPal())}>
                {copy.roleplay}
              </Button>
              <Button
                mode="outlined"
                testID="familiar-new-vision"
                onPress={() => setDraft(createNewVideoPal())}>
                {copy.vision}
              </Button>
            </View>
            {ENABLE_PALSHUB_INTEGRATION === 'true' ? (
              <Button onPress={() => setCatalog(true)}>{copy.catalog}</Button>
            ) : null}
          </Panel>
        }
      />
      {draft && (
        <PalSheet pal={draft} isVisible onClose={() => setDraft(null)} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  page: {flex: 1},
  content: {padding: 16, gap: 16},
  header: {gap: 16},
  summon: {gap: 8},
  row: {gap: 16},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
});
