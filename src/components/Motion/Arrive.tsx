import React, {useEffect, useRef} from 'react';
import {
  Animated,
  Easing,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

interface ArriveProps extends ViewProps {
  /** Wait this long, so a list can appear one item after another. */
  delay?: number;
  /** Starting offset in points. Negative x comes from the left. */
  x?: number;
  y?: number;
  duration?: number;
  /** Plays again each time this value changes. */
  replay?: unknown;
  /** False shows the children at once. */
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Fades its children in while they settle into place. */
export const Arrive: React.FC<ArriveProps> = ({
  delay = 0,
  x = 0,
  y = 8,
  duration = 260,
  replay,
  active = true,
  style,
  children,
  ...rest
}) => {
  const still = !!useReducedMotion() || !active;
  const shown = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      shown.setValue(1);
      return;
    }
    shown.setValue(0);
    const move = Animated.timing(shown, {
      toValue: 1,
      delay,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    move.start();
    return () => move.stop();
  }, [delay, duration, replay, shown, still]);
  const from = (offset: number) =>
    shown.interpolate({inputRange: [0, 1], outputRange: [offset, 0]});
  return (
    <Animated.View
      {...rest}
      style={[
        style,
        {
          opacity: shown,
          transform: [{translateX: from(x)}, {translateY: from(y)}],
        },
      ]}>
      {children}
    </Animated.View>
  );
};
