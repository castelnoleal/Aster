import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Animated, AppState, Easing, Pressable, StyleSheet} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';

import {familiarFrames, type PortraitFrame} from '../../assets/familiars';
import {useTheme} from '../../hooks';
import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';

export type FamiliarMood = 'idle' | 'listening' | 'thinking' | 'concerned';

interface FamiliarPortraitProps {
  familiar: FamiliarKey;
  form: FamiliarForm;
  name: string;
  size: number;
  mood?: FamiliarMood;
}

const RESTING_FRAME: Record<FamiliarMood, PortraitFrame> = {
  idle: 'idle',
  listening: 'idle',
  thinking: 'right',
  concerned: 'concerned',
};
const FRAMES: PortraitFrame[] = [
  'idle',
  'half',
  'closed',
  'left',
  'right',
  'smile',
  'concerned',
];
const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

/**
 * A familiar that breathes, blinks, glances around and smiles when tapped.
 * Holds still when the system asks for reduced motion or the app is hidden.
 */
export const FamiliarPortrait: React.FC<FamiliarPortraitProps> = ({
  familiar,
  form,
  name,
  size,
  mood = 'idle',
}) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [frame, setFrame] = useState<PortraitFrame>(RESTING_FRAME[mood]);
  const [visible, setVisible] = useState(
    AppState.currentState !== 'background',
  );
  const sway = useRef(new Animated.Value(0)).current;
  const nod = useRef(new Animated.Value(0)).current;
  const morph = useRef(new Animated.Value(0)).current;
  const [departing, setDeparting] = useState<FamiliarForm | null>(null);
  const shownForm = useRef(form);
  const smileUntil = useRef(0);
  const still = !!reduceMotion || !visible;
  const rest = RESTING_FRAME[mood];

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      setVisible(state === 'active'),
    );
    return () => subscription?.remove();
  }, []);

  useEffect(() => {
    setFrame(rest);
    if (still) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const play = (steps: Array<[PortraitFrame, number]>, done: () => void) => {
      const [step, ...later] = steps;
      if (!step) {
        done();
        return;
      }
      setFrame(step[0]);
      timer = setTimeout(() => play(later, done), step[1]);
    };
    const next = () => {
      const base = Date.now() < smileUntil.current ? 'smile' : rest;
      setFrame(base);
      timer = setTimeout(
        () => {
          const roll = Math.random();
          const steps: Array<[PortraitFrame, number]> =
            roll < 0.62
              ? [
                  ['half', 60],
                  ['closed', 90],
                  ['half', 70],
                ]
              : roll < 0.88
                ? [[roll < 0.75 ? 'left' : 'right', between(700, 1700)]]
                : [['smile', 1700]];
          play(steps, next);
        },
        between(1500, 3600),
      );
    };
    next();
    return () => clearTimeout(timer);
  }, [still, rest, familiar, form]);

  useEffect(() => {
    if (still) {
      sway.setValue(0);
      return;
    }
    const breathe = Animated.loop(
      Animated.sequence(
        [1, -1].map(toValue =>
          Animated.timing(sway, {
            toValue,
            duration: 2300,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    breathe.start();
    return () => breathe.stop();
  }, [still, sway]);

  useEffect(() => {
    const previous = shownForm.current;
    shownForm.current = form;
    if (previous === form || still) {
      return;
    }
    setDeparting(previous);
    morph.setValue(0);
    const change = Animated.timing(morph, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    });
    change.start(() => setDeparting(null));
    return () => change.stop();
  }, [form, morph, still]);

  const greet = useCallback(() => {
    smileUntil.current = Date.now() + 1600;
    setFrame('smile');
    if (!still) {
      nod.setValue(1);
      Animated.spring(nod, {
        toValue: 0,
        friction: 3,
        useNativeDriver: true,
      }).start();
    }
  }, [nod, still]);

  const frames = familiarFrames[familiar][form];
  const amplitude = size / 90;
  const translateY = Animated.add(
    sway.interpolate({
      inputRange: [-1, 1],
      outputRange: [-amplitude, amplitude],
    }),
    nod.interpolate({inputRange: [0, 1], outputRange: [0, amplitude * 3]}),
  );
  const rotate = sway.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-0.7deg', '0.7deg'],
  });

  return (
    <Pressable
      testID={`familiar-portrait-${familiar}-${form}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={name}
      onPress={greet}
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: size > 80 ? 3 : 2,
          borderColor: theme.colors.accent.rose,
        },
      ]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {transform: [{translateY}, {rotate}, {scale: 1.05}]},
        ]}>
        {FRAMES.map(key => (
          <Animated.Image
            key={key}
            source={frames[key]}
            fadeDuration={0}
            style={[
              StyleSheet.absoluteFill,
              styles.image,
              {opacity: key === frame ? 1 : 0},
            ]}
          />
        ))}
        {departing && (
          <Animated.Image
            source={familiarFrames[familiar][departing].idle}
            fadeDuration={0}
            style={[
              StyleSheet.absoluteFill,
              styles.image,
              {
                opacity: morph.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
                transform: [
                  {
                    scale: morph.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.09],
                    }),
                  },
                ],
              },
            ]}
          />
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: '#36151D',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
