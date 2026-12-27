import React from 'react';
import {StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';
import {AsterIcon, type AsterIconName} from '../AsterIcon';
import {Press} from '../Motion';

interface ToolButtonProps {
  label: string;
  icon: AsterIconName;
  onPress?: () => void;
  testID?: string;
  labelTestID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
  /** Shown in the accent colour while the tool is on. */
  on?: boolean;
}

/** A quiet button in the composer: a thin icon and one word. */
export const ToolButton: React.FC<ToolButtonProps> = ({
  label,
  icon,
  onPress,
  testID,
  labelTestID,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
  on,
}) => {
  const {colors} = useTheme();
  const color = on ? colors.secondary : colors.onSurface;
  return (
    <Press
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled,
        ...(on === undefined ? {} : {selected: on}),
      }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.off]}>
      <AsterIcon name={icon} size={17} color={color} />
      <Text
        testID={labelTestID}
        numberOfLines={1}
        style={[styles.label, {color}]}>
        {label}
      </Text>
    </Press>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 38,
    maxWidth: 158,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 4,
  },
  off: {opacity: 0.45},
  label: {flexShrink: 1, fontSize: 14, lineHeight: 20},
});
