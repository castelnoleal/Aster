import React, {useContext} from 'react';
import {StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';
import {observer} from 'mobx-react';

import {useTheme} from '../../hooks';
import {modelStore, ttsStore, voiceModeStore} from '../../store';
import {L10nContext} from '../../utils';
import {assistant, derivedText} from '../../utils/chat';
import {AsterIcon} from '../AsterIcon';
import {Press} from '../Motion';
import type {MessageType} from '../../utils/types';

const styles = StyleSheet.create({
  button: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  label: {fontSize: 15, lineHeight: 21},
  disabled: {
    opacity: 0.5,
  },
});

export const shouldShowPlayButton = (message: MessageType.Any): boolean => {
  if (!ttsStore.isTTSAvailable) {
    return false;
  }

  if (message.type !== 'text' && message.type !== 'assistant_turn') {
    return false;
  }

  if (message.author?.id !== assistant.id) {
    return false;
  }

  if (derivedText(message).trim().length === 0) {
    return false;
  }

  // For legacy `text`: completionResult is set once streaming finishes.
  // For `assistant_turn`: streaming is over when the runner has stopped
  // emitting partial steps. Gate on `modelStore.isStreaming` either way.
  const hasFinalResult =
    message.type === 'text'
      ? !!message.metadata?.completionResult
      : !(message.steps ?? []).some(s => s.partial);
  return hasFinalResult || !modelStore.isStreaming;
};

interface PlayButtonProps {
  message: MessageType.Any;
}

/**
 * Per-message replay button. The caller gates it with `shouldShowPlayButton`.
 *
 * Designed to sit in the Bubble footer row alongside copy/timings.
 */
export const PlayButton: React.FC<PlayButtonProps> = observer(({message}) => {
  const theme = useTheme();
  const l10n = useContext(L10nContext);

  const speakableText = derivedText(message);
  const playbackState = ttsStore.playbackState;
  const isThisPlaying =
    (playbackState.mode === 'playing' || playbackState.mode === 'streaming') &&
    playbackState.messageId === message.id;

  const voiceModeOpen = voiceModeStore.isOpen;

  const handlePress = () => {
    if (isThisPlaying) {
      ttsStore.stop().catch(() => {});
      return;
    }
    if (ttsStore.currentVoice == null) {
      ttsStore.openSetupSheet();
      return;
    }
    const hadReasoning =
      message.type === 'assistant_turn'
        ? (message.steps ?? []).some(s => s.reasoningContent?.trim())
        : !!message.metadata?.completionResult?.reasoning_content?.trim();
    ttsStore.play(message.id, speakableText, {hadReasoning}).catch(() => {});
  };

  return (
    <Press
      onPress={handlePress}
      disabled={voiceModeOpen}
      style={[
        styles.button,
        {borderColor: theme.colors.outline},
        voiceModeOpen && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityState={{disabled: voiceModeOpen}}
      accessibilityLabel={
        isThisPlaying
          ? l10n.voiceAndSpeech.stopMessageLabel
          : l10n.voiceAndSpeech.playMessageLabel
      }
      testID={`playbutton-${message.id}`}>
      <AsterIcon
        name={isThisPlaying ? 'stop' : 'listen'}
        size={17}
        color={theme.colors.onSurface}
      />
      <Text style={styles.label}>
        {isThisPlaying ? l10n.look.stopReading : l10n.look.readAloud}
      </Text>
    </Press>
  );
});
