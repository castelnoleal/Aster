import React, {useContext, useState} from 'react';
import {Keyboard} from 'react-native';

import {observer} from 'mobx-react';

import {MicSetupSheet} from '../MicSetupSheet';
import {asrStore} from '../../store';
import {L10nContext} from '../../utils';
import {ToolButton} from '../ToolButton';

interface MicButtonProps {
  /** Start a voice capture. */
  onStart: () => void;
}

/**
 * The composer's Dictate tool.
 *
 * Self-gates: renders `null` when the ASR availability gate is closed. When
 * the gate is open but the in-use tier is not installed, a press opens
 * `MicSetupSheet` in place instead of recording. When ready, a tap starts a
 * capture; the composer then shows `VoiceRecordingBar`.
 */
export const MicButton: React.FC<MicButtonProps> = observer(({onStart}) => {
  const l10n = useContext(L10nContext);
  const [setupOpen, setSetupOpen] = useState(false);

  if (!asrStore.asrAvailable) {
    return null;
  }

  return (
    <>
      {asrStore.isSelectedTierReady ? (
        <ToolButton
          icon="mic"
          label={l10n.look.dictate}
          onPress={onStart}
          disabled={asrStore.captureState === 'requesting_perm'}
          accessibilityLabel={l10n.voiceInput.micLabel}
          testID="mic-button"
        />
      ) : (
        <ToolButton
          icon="mic"
          label={l10n.look.dictate}
          onPress={() => {
            Keyboard.dismiss();
            setSetupOpen(true);
          }}
          accessibilityLabel={l10n.voiceInput.setupLabel}
          testID="mic-button-setup"
        />
      )}
      {setupOpen && <MicSetupSheet onClosed={() => setSetupOpen(false)} />}
    </>
  );
});
