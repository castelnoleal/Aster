import React, {useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useReducedMotion} from 'react-native-reanimated';

import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';
import {SPARKS} from './behaviour';

const COUNT: Record<FamiliarForm, number> = {light: 5, moderate: 7, full: 9};

const Mote: React.FC<{
  path: string;
  color: string;
  width: number;
  height: number;
  index: number;
}> = ({path, color, width, height, index}) => {
  const travel = useRef(new Animated.Value(0)).current;
  const way = useMemo(() => {
    // Spread over the width, a little apart from an even grid.
    const x = ((index * 0.618 + Math.random() * 0.12) % 1) * width;
    return {
      x,
      drift: (Math.random() - 0.5) * 70,
      size: 9 + Math.random() * 10,
      duration: 5200 + Math.random() * 4200,
      wait: index * 550 + Math.random() * 900,
      turn: `${Math.round(Math.random() * 280 - 140)}deg`,
    };
  }, [index, width]);
  useEffect(() => {
    const rise = Animated.loop(
      Animated.sequence([
        Animated.delay(way.wait),
        Animated.timing(travel, {
          toValue: 1,
          duration: way.duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(travel, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    rise.start();
    return () => rise.stop();
  }, [travel, way]);
  return (
    <Animated.View
      style={[
        styles.mote,
        {
          left: way.x,
          opacity: travel.interpolate({
            inputRange: [0, 0.18, 0.75, 1],
            outputRange: [0, 0.9, 0.65, 0],
          }),
          transform: [
            {
              translateY: travel.interpolate({
                inputRange: [0, 1],
                outputRange: [height * 0.92, 0],
              }),
            },
            {
              translateX: travel.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0, way.drift, way.drift * 0.3],
              }),
            },
            {
              rotate: travel.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', way.turn],
              }),
            },
          ],
        },
      ]}>
      <Svg width={way.size} height={way.size} viewBox="0 0 24 24">
        <Path d={path} fill={color} />
      </Svg>
    </Animated.View>
  );
};

/**
 * What hangs in the air around a familiar: petals for Vesper, embers for
 * Cinder, and so on. Deeper forms stir up more of it.
 */
export const FamiliarAura: React.FC<{
  familiar: FamiliarKey;
  form: FamiliarForm;
  width: number;
  height: number;
}> = ({familiar, form, width, height}) => {
  if (useReducedMotion()) {
    return null;
  }
  const {path, color} = SPARKS[familiar];
  return (
    <View
      testID="familiar-aura"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.field, {width, height, marginLeft: -width / 2}]}>
      {Array.from({length: COUNT[form]}, (_, index) => (
        <Mote
          key={`${familiar}-${index}`}
          {...{path, color, width, height, index}}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {position: 'absolute', top: 0, left: '50%'},
  mote: {position: 'absolute', top: 0},
});
