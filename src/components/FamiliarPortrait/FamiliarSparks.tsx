import React, {useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';

import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';
import {SPARK_COUNT, SPARKS} from './behaviour';

interface FamiliarSparksProps {
  familiar: FamiliarKey;
  form: FamiliarForm;
  size: number;
  /** Fewer, slower pieces while the familiar is thinking. */
  gentle?: boolean;
  onEnd: () => void;
}

/** One burst of petals, embers, stars or feathers around a portrait. */
export const FamiliarSparks: React.FC<FamiliarSparksProps> = ({
  familiar,
  form,
  size,
  gentle = false,
  onEnd,
}) => {
  const progress = useRef(new Animated.Value(0)).current;
  const finish = useRef(onEnd);
  finish.current = onEnd;
  const {path, color} = SPARKS[familiar];
  const count = gentle ? 3 : SPARK_COUNT[form];

  const pieces = useMemo(
    () =>
      Array.from({length: count}, (_, index) => {
        const angle =
          ((index + Math.random() * 0.7) / count) * Math.PI * 2 - Math.PI / 2;
        const reach = size * (0.52 + Math.random() * 0.2);
        return {
          dx: Math.cos(angle) * reach,
          // Everything drifts up a little, like warm air.
          dy: Math.sin(angle) * reach - size * 0.08,
          spin: `${Math.round(Math.random() * 360 - 180)}deg`,
          scale: 0.7 + Math.random() * 0.6,
        };
      }),
    [count, size],
  );

  useEffect(() => {
    const flight = Animated.timing(progress, {
      toValue: 1,
      duration: gentle ? 1700 : 1050,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    flight.start(({finished}) => finished && finish.current());
    return () => flight.stop();
  }, [gentle, progress]);

  const piece = Math.max(9, Math.min(22, size * 0.13));
  const opacity = progress.interpolate({
    inputRange: [0, 0.15, 0.6, 1],
    outputRange: [0, 1, 0.9, 0],
  });

  return (
    <View
      testID="familiar-sparks"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.field}>
      {pieces.map((flying, index) => (
        <Animated.View
          key={index}
          style={[
            styles.piece,
            {
              opacity,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [flying.dx * 0.55, flying.dx],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [flying.dy * 0.55, flying.dy],
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', flying.spin],
                  }),
                },
                {scale: flying.scale},
              ],
            },
          ]}>
          <Svg width={piece} height={piece} viewBox="0 0 24 24">
            <Path d={path} fill={color} />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  piece: {position: 'absolute'},
});
