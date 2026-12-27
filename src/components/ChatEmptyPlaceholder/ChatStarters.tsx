import React, {useContext} from 'react';
import {View} from 'react-native';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {modelStore} from '../../store';
import type {Pal} from '../../types/pal';
import {L10nContext} from '../../utils';
import {familiarKeyFor} from '../../utils/familiars';
import {ROUTES} from '../../utils/navigationConstants';
import {Button} from '../AsterButton';
import {AsterIcon, type AsterIconName} from '../AsterIcon';
import {Arrive, Press} from '../Motion';

import {createStyles} from './styles';

interface ChatStartersProps {
  pal?: Pal;
  /** Puts a beginning in the composer for the person to finish. */
  onFill: (text: string) => void;
  /** Sends a prompt that is complete as it stands. */
  onSend: (text: string) => void;
  onReadFile?: () => void;
}

/** Under the first composer: ways to begin, or the way to a first model. */
export const ChatStarters: React.FC<ChatStartersProps> = observer(
  ({pal, onFill, onSend, onReadFile}) => {
    const theme = useTheme();
    const styles = createStyles({theme});
    const l10n = useContext(L10nContext);
    const copy = l10n.look;
    const navigation = useNavigation<NavigationProp<any>>();

    if (
      !modelStore.activeModelId &&
      !modelStore.isContextLoading &&
      modelStore.availableModels.length === 0
    ) {
      return (
        <Arrive delay={180} style={styles.needModel}>
          <Text style={styles.needModelText}>
            {pal ? t(copy.needModel, {name: pal.name}) : copy.needModelAnyone}
          </Text>
          <View style={styles.choices}>
            <Button
              mode="contained"
              testID="start-download"
              onPress={() => navigation.navigate(ROUTES.MODELS)}>
              {copy.download}
            </Button>
            <Button
              mode="outlined"
              testID="start-account"
              onPress={() => navigation.navigate(ROUTES.CONNECTIONS)}>
              {copy.account}
            </Button>
          </View>
        </Arrive>
      );
    }

    const familiar = familiarKeyFor(pal);
    const starters: Array<{
      text: string;
      icon?: AsterIconName;
      onPress: () => void;
    }> = familiar
      ? copy.starters[familiar].map(text => ({
          text,
          onPress: () => onFill(`${text}: `),
        }))
      : modelStore.activeModelId
        ? (pal?.greeting?.suggestedPrompts ?? []).map(text => ({
            text,
            onPress: () => onSend(text),
          }))
        : [];
    if (onReadFile) {
      starters.push({text: copy.readFile, icon: 'attach', onPress: onReadFile});
    }
    return (
      <View style={styles.starters} testID="suggested-prompts-row">
        {starters.map(({text, icon, onPress}, index) => (
          <Arrive key={text} delay={160 + index * 55} y={12}>
            <Press
              testID={`suggested-prompt-chip-${index}`}
              accessibilityRole="button"
              onPress={onPress}
              style={styles.starter}>
              {icon ? (
                <AsterIcon
                  name={icon}
                  size={16}
                  color={theme.colors.onSurface}
                />
              ) : null}
              <Text style={styles.starterText}>{text}</Text>
            </Press>
          </Arrive>
        ))}
      </View>
    );
  },
);
