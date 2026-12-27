import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

import {familiarFrames, type PortraitFrame} from '../../assets/familiars';
import type {FamiliarKey} from '../../utils/familiars';

const SHOWN: PortraitFrame[] = ['idle', 'half', 'closed', 'smile'];
const ACT: Array<[PortraitFrame, number]> = [
  ['half', 60],
  ['closed', 90],
  ['half', 70],
];

/**
 * A portrait that blinks and now and then smiles, for cards whose touch
 * already does something else.
 */
export const BlinkingFamiliar: React.FC<{
  familiar: FamiliarKey;
  label?: string;
}> = ({familiar, label}) => {
  const reduceMotion = useReducedMotion();
  const [frame, setFrame] = useState<PortraitFrame>('idle');

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const play = (steps: Array<[PortraitFrame, number]>) => {
      const [step, ...later] = steps;
      setFrame(step ? step[0] : 'idle');
      timer = step
        ? setTimeout(() => play(later), step[1])
        : setTimeout(
            () => play(Math.random() < 0.8 ? ACT : [['smile', 1500]]),
            2200 + Math.random() * 3800,
          );
    };
    play([]);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <View
      style={StyleSheet.absoluteFill}
      accessible={!!label}
      accessibilityRole="image"
      accessibilityLabel={label}>
      {SHOWN.map(key => (
        <Image
          key={key}
          source={familiarFrames[familiar].light[key]}
          fadeDuration={0}
          resizeMode="cover"
          style={[
            StyleSheet.absoluteFill,
            styles.image,
            {opacity: key === frame ? 1 : 0},
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  image: {width: '100%', height: '100%'},
});
