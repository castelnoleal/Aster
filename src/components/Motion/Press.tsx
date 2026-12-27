import React, {useRef} from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A Pressable that gives a little under the finger and springs back. */
export const Press: React.FC<
  Omit<PressableProps, 'style'> & {
    style?: StyleProp<ViewStyle>;
    depth?: number;
  }
> = ({style, depth = 0.96, onPressIn, onPressOut, ...rest}) => {
  const still = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const go = (toValue: number) =>
    !still &&
    Animated.spring(scale, {
      toValue,
      friction: 6,
      tension: 220,
      useNativeDriver: true,
    }).start();
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={event => {
        go(depth);
        onPressIn?.(event);
      }}
      onPressOut={event => {
        go(1);
        onPressOut?.(event);
      }}
      style={[style, {transform: [{scale}]}]}
    />
  );
};
