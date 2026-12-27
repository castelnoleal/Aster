import React, {useContext, useState} from 'react';
import {FlatList, StyleSheet, View, useWindowDimensions} from 'react-native';
import {Button, Searchbar, Text} from 'react-native-paper';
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
import {chunkIntoRows, computePalGridLayout} from './palGridLayout';
import {FamiliarEmblem} from '../../components/FamiliarEmblem';
import {PalGridRow} from './components';
import {PalsScreen as Catalog} from './PalsScreen';

export const FamiliarsScreen = observer(() => {
  const {colors, typography} = useTheme();
  const copy = useContext(L10nContext).familiars;
  const [catalog, setCatalog] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Partial<Pal> | null>(null);
  const {width} = useWindowDimensions();
  const {columns, cardWidth} = computePalGridLayout(width);
  const needle = query.trim().toLocaleLowerCase();
  const collection = palStore.pals.filter(item =>
    (item.name + ' ' + (item.description || ''))
      .toLocaleLowerCase()
      .includes(needle),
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
        data={chunkIntoRows(collection, columns)}
        keyExtractor={row => row.key}
        ListHeaderComponent={
          <View style={styles.header}>
            <View
              style={[
                styles.panel,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.outline,
                },
              ]}>
              <Text
                variant="headlineLarge"
                style={{
                  color: colors.onSurface,
                  fontFamily: typography.headlineH1.fontFamily,
                }}>
                {copy.title}
              </Text>
              <Text
                variant="bodyMedium"
                style={{color: colors.onSurfaceVariant}}>
                {copy.subtitle}
              </Text>
              <Text variant="titleSmall">{copy.summon}</Text>
              <View style={styles.actions}>
                {ONBOARDING_PALS.map(def => (
                  <Button
                    compact
                    key={def.key}
                    icon={() => <FamiliarEmblem kind={def.key} size={20} />}
                    textColor={colors.onSurface}
                    onPress={() => summon(def)}
                    accessibilityLabel={def.name + '. ' + def.description}>
                    {def.name}
                  </Button>
                ))}
              </View>
              <View style={styles.actions}>
                <Button
                  compact
                  mode="contained"
                  onPress={() => setDraft(createNewAssistantPal())}>
                  {copy.assistant}
                </Button>
                <Button
                  compact
                  mode="outlined"
                  onPress={() => setDraft(createNewRoleplayPal())}>
                  {copy.roleplay}
                </Button>
                <Button
                  compact
                  mode="outlined"
                  onPress={() => setDraft(createNewVideoPal())}>
                  {copy.vision}
                </Button>
              </View>
            </View>
            <Searchbar
              value={query}
              placeholder={copy.search}
              onChangeText={setQuery}
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.outline,
                borderWidth: 1,
              }}
            />
          </View>
        }
        renderItem={({item}) => (
          <PalGridRow
            row={item}
            cardWidth={cardWidth}
            onPalPress={entry => {
              const familiar = collection.find(
                record => record.id === entry.id,
              );
              if (familiar) setDraft(preparePalForEditing(familiar));
            }}
          />
        )}
        ListEmptyComponent={<Text>{copy.empty}</Text>}
        ListFooterComponent={
          ENABLE_PALSHUB_INTEGRATION === 'true' ? (
            <Button onPress={() => setCatalog(true)}>{copy.catalog}</Button>
          ) : undefined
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
  panel: {borderWidth: 1, borderRadius: 16, padding: 18, gap: 10},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
});
