import React, {useContext} from 'react';
import {View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import AsterMark from '../../assets/aster-mark.svg';
import {useTheme} from '../../hooks';
import {t} from '../../locales';
import {chatSessionStore, modelStore, palStore, uiStore} from '../../store';
import {L10nContext} from '../../utils';
import {familiarKeyFor} from '../../utils/familiars';
import {FamiliarForms} from '../FamiliarForms';
import type {FamiliarMood} from '../FamiliarPortrait';
import {Arrive} from '../Motion';

import {createStyles} from './styles';

/** The page before the first word: the familiar, and one question. */
export const ChatEmptyPlaceholder: React.FC<{mood?: FamiliarMood}> = observer(
  ({mood}) => {
    const theme = useTheme();
    const l10n = useContext(L10nContext);
    const styles = createStyles({theme});
    const pal = palStore.pals.find(
      item => item.id === chatSessionStore.activePalId,
    );
    const familiar = familiarKeyFor(pal);
    // Chosen during the introduction, and its model is still on the way.
    const arriving = modelStore.activeModelId
      ? undefined
      : modelStore.activeDownloads
          .map(({modelId}) =>
            palStore.pals.find(
              item =>
                item.source === 'local' && item.defaultModel?.id === modelId,
            ),
          )
          .find(Boolean);
    const copy = l10n.components.chatEmptyPlaceholder;

    return (
      <View style={styles.container} testID="chat-start">
        <Arrive y={14} duration={420} replay={pal?.id}>
          {pal && familiar ? (
            <FamiliarForms pal={pal} mood={mood} />
          ) : (
            <AsterMark width={96} height={96} />
          )}
        </Arrive>
        <Arrive y={10} delay={90} duration={380} replay={pal?.id}>
          <Text accessibilityRole="header" style={styles.begin}>
            {arriving
              ? t(copy.gettingReadyTitle, {name: arriving.name})
              : uiStore.masterName
                ? t(l10n.familiarForms.beginNamed, {name: uiStore.masterName})
                : l10n.familiarForms.begin}
          </Text>
          <Text style={styles.description}>
            {arriving
              ? copy.gettingReadyDescription
              : familiar
                ? `${pal?.name} · ${l10n.familiars.species[familiar]}`
                : (pal?.greeting?.text ?? pal?.name)}
          </Text>
        </Arrive>
      </View>
    );
  },
);
