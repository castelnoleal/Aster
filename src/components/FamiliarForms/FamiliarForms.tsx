import React, {useContext, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks';
import {chatSessionStore, uiStore} from '../../store';
import type {Pal} from '../../types/pal';
import {L10nContext} from '../../utils';
import {FAMILIAR_FORMS, familiarKeyFor} from '../../utils/familiars';
import {
  FamiliarPortrait,
  type FamiliarMood,
  type FamiliarReaction,
} from '../FamiliarPortrait';

const LINE_MS = 2600;

interface FamiliarFormsProps {
  pal: Pal;
  mood?: FamiliarMood;
  /** Small horizontal version shown above the composer during a chat. */
  compact?: boolean;
  disabled?: boolean;
}

/** Portrait plus the Light / Moderate / Full thinking-depth choice. */
export const FamiliarForms: React.FC<FamiliarFormsProps> = observer(
  ({pal, mood, compact = false, disabled = false}) => {
    const theme = useTheme();
    const l10n = useContext(L10nContext);
    const familiar = familiarKeyFor(pal);
    const [reaction, setReaction] = useState<FamiliarReaction | null>(null);
    const quiet = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(quiet.current), []);
    if (!familiar) {
      return null;
    }
    const form = chatSessionStore.formFor(pal.id);
    const labels = l10n.familiarForms;
    const line = reaction && l10n.familiarLines[familiar][reaction];
    const speak = (next: FamiliarReaction) => {
      setReaction(next);
      clearTimeout(quiet.current);
      quiet.current = setTimeout(() => setReaction(null), LINE_MS);
    };

    return (
      <View style={compact ? styles.compact : styles.full}>
        <FamiliarPortrait
          familiar={familiar}
          form={form}
          name={pal.name}
          mood={mood}
          hint={labels.touch}
          onReact={speak}
          size={compact ? 48 : 122}
        />
        <View style={compact ? styles.compactControls : styles.controls}>
          <Text
            testID="familiar-line"
            variant="labelSmall"
            numberOfLines={1}
            accessibilityLiveRegion="polite"
            style={{
              color: line
                ? theme.colors.secondary
                : theme.colors.onSurfaceVariant,
            }}>
            {line ?? `${pal.name} · ${labels.depth}`}
          </Text>
          <View
            accessibilityRole="radiogroup"
            style={[
              styles.options,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.primaryContainer,
              },
            ]}>
            {FAMILIAR_FORMS.map(option => {
              const selected = option === form;
              return (
                <Pressable
                  key={option}
                  testID={`familiar-form-${option}`}
                  accessibilityRole="radio"
                  accessibilityState={{checked: selected, disabled}}
                  disabled={disabled}
                  hitSlop={{top: 8, bottom: 8}}
                  onPress={() => {
                    uiStore.setFamiliarForm(pal.id, option);
                    chatSessionStore.setSessionForm(option);
                  }}
                  style={[
                    styles.option,
                    compact && styles.compactOption,
                    selected && {backgroundColor: theme.colors.accent.rose},
                  ]}>
                  <Text
                    variant="labelMedium"
                    style={{
                      color: selected
                        ? theme.colors.accent.onRose
                        : theme.colors.onSurface,
                    }}>
                    {labels[option]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  full: {alignItems: 'center', gap: 12},
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  controls: {alignItems: 'center', gap: 6},
  compactControls: {gap: 3},
  options: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 22,
    padding: 3,
    gap: 2,
  },
  option: {borderRadius: 18, paddingHorizontal: 16, paddingVertical: 7},
  compactOption: {paddingHorizontal: 12, paddingVertical: 4},
});
