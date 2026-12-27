import React, {useContext} from 'react';

import {observer} from 'mobx-react';

import {modelStore, voiceModeStore} from '../../store';
import {L10nContext} from '../../utils';
import {ToolButton} from '../ToolButton';

interface VoiceModeButtonProps {
  onPress: () => void;
}

/** The composer's Talk tool, offered while nothing has been typed. */
export const VoiceModeButton: React.FC<VoiceModeButtonProps> = observer(
  ({onPress}) => {
    const l10n = useContext(L10nContext);
    if (!voiceModeStore.supported) {
      return null;
    }
    return (
      <ToolButton
        testID="voice-mode-button"
        icon="talk"
        label={l10n.look.talk}
        accessibilityLabel={
          voiceModeStore.isUnlocked
            ? l10n.voiceMode.startLabel
            : l10n.voiceMode.startLockedLabel
        }
        accessibilityHint={
          voiceModeStore.isUnlocked ? undefined : l10n.voiceMode.startLockedHint
        }
        disabled={modelStore.isContextLoading}
        onPress={onPress}
      />
    );
  },
);
