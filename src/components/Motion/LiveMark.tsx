import React, {useEffect, useRef} from 'react';
import {Animated, Easing} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

import AsterMark from '../../assets/aster-mark.svg';

/** Aster's mark. It breathes while a reply is being written. */
export const LiveMark: React.FC<{size: number; busy?: boolean}> = ({
  size,
  busy = false,
}) => {
  const still = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!busy || still) {
      pulse.setValue(0);
      return;
    }
    const step = (toValue: number) =>
      Animated.timing(pulse, {
        toValue,
        duration: 620,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const beat = Animated.loop(Animated.sequence([step(1), step(0)]));
    beat.start();
    return () => beat.stop();
  }, [busy, pulse, still]);
  const between = (low: number, high: number) =>
    pulse.interpolate({inputRange: [0, 1], outputRange: [low, high]});
  return (
    <Animated.View
      style={{
        opacity: between(1, 0.55),
        transform: [{scale: between(1, 1.16)}],
      }}>
      <AsterMark width={size} height={size} />
    </Animated.View>
  );
};
