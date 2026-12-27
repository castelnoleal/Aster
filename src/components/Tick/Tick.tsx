import React, {useEffect, useRef} from 'react';
import {Animated, Pressable, StyleSheet} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

import {useTheme} from '../../hooks/useTheme';
import {AsterIcon} from '../AsterIcon';

interface TickProps {
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/** A small square that is either ticked or not. */
export const Tick: React.FC<TickProps> = ({
  value = false,
  onValueChange,
  disabled = false,
  ...rest
}) => {
  const {colors} = useTheme();
  const still = useReducedMotion();
  const shown = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      shown.setValue(value ? 1 : 0);
      return;
    }
    const pop = Animated.spring(shown, {
      toValue: value ? 1 : 0,
      friction: 6,
      tension: 180,
      useNativeDriver: true,
    });
    pop.start();
    return () => pop.stop();
  }, [shown, still, value]);
  return (
    <Pressable
      {...rest}
      accessibilityRole="checkbox"
      accessibilityState={{checked: value, disabled}}
      disabled={disabled}
      hitSlop={13}
      onPress={() => onValueChange?.(!value)}
      style={[
        styles.box,
        {
          borderColor: value ? colors.accent.rose : colors.onSurfaceVariant,
          backgroundColor: colors.accent.field,
        },
        disabled && styles.off,
      ]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.fill,
          {
            backgroundColor: colors.accent.rose,
            opacity: shown,
            transform: [{scale: shown}],
          },
        ]}>
        <AsterIcon
          name="check"
          size={14}
          weight={3}
          color={colors.accent.onRose}
        />
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  box: {
    width: 20,
    height: 20,
    margin: 2,
    borderWidth: 1.5,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {alignItems: 'center', justifyContent: 'center'},
  off: {opacity: 0.45},
});
