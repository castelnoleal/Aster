import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';

import type {FamiliarKey} from '../../utils/familiars';
import {SPARKS} from './behaviour';

const TURN_MS = 2600;

/** Three of the familiar's own sparks, circling while it works. */
export const ThinkingOrbit: React.FC<{familiar: FamiliarKey; size: number}> = ({
  familiar,
  size,
}) => {
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const circle = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: TURN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    circle.start();
    return () => circle.stop();
  }, [turn]);
  const {path, color} = SPARKS[familiar];
  const piece = Math.max(8, size * 0.1);
  return (
    <Animated.View
      testID="familiar-orbit"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          transform: [
            {
              rotate: turn.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '360deg'],
              }),
            },
          ],
        },
      ]}>
      {[0, 1, 2].map(index => (
        <View
          key={index}
          style={[
            StyleSheet.absoluteFill,
            styles.spoke,
            {
              opacity: 1 - index * 0.28,
              transform: [{rotate: `${-index * 28}deg`}],
            },
          ]}>
          <View style={{marginTop: -piece * 0.85}}>
            <Svg
              width={piece * (1 - index * 0.2)}
              height={piece * (1 - index * 0.2)}
              viewBox="0 0 24 24">
              <Path d={path} fill={color} />
            </Svg>
          </View>
        </View>
      ))}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  spoke: {alignItems: 'center'},
});
