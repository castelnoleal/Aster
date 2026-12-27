import * as React from 'react';
import {
  GestureResponderEvent,
  StyleSheet,
  TouchableOpacity,
  TouchableOpacityProps,
} from 'react-native';

import {useTheme} from '../../hooks';

import {L10nContext} from '../../utils';
import {AsterIcon} from '../AsterIcon';

export interface SendButtonPropsAdditionalProps {
  touchableOpacityProps?: TouchableOpacityProps;
  /** Fill behind the icon. */
  color?: string;
  iconColor?: string;
}

export interface SendButtonProps extends SendButtonPropsAdditionalProps {
  /** Callback for send button tap event */
  onPress: () => void;
}

export const SendButton = ({
  onPress,
  color,
  iconColor,
  touchableOpacityProps,
}: SendButtonProps) => {
  const l10n = React.useContext(L10nContext);
  const theme = useTheme();
  const handlePress = (event: GestureResponderEvent) => {
    onPress();
    touchableOpacityProps?.onPress?.(event);
  };

  return (
    <TouchableOpacity
      accessibilityLabel={l10n.components.sendButton.accessibilityLabel}
      accessibilityRole="button"
      testID="send-button"
      {...touchableOpacityProps}
      onPress={handlePress}
      style={[
        styles.sendButton,
        {backgroundColor: color ?? theme.colors.primary},
      ]}>
      {theme.icons?.sendButtonIcon?.() ?? (
        <AsterIcon
          name="send"
          size={18}
          color={iconColor ?? theme.colors.onPrimary}
        />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  sendButton: {
    borderRadius: 10,
    // Minimum 40pt touch target for accessibility
    height: 42,
    width: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
