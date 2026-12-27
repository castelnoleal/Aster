import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from 'react-native';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import {useReducedMotion} from 'react-native-reanimated';

import {familiarFrames, type PortraitFrame} from '../../assets/familiars';
import {useTheme} from '../../hooks';
import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';
import {
  COMBO_MS,
  RESTING_FRAME,
  TICKLE_TURNS,
  nextIdleBeats,
  reactionForTap,
  type Beat,
  type FamiliarMood,
  type FamiliarReaction,
  type Pose,
} from './behaviour';
import {FamiliarSparks} from './FamiliarSparks';
import {ThinkingOrbit} from './ThinkingOrbit';

interface FamiliarPortraitProps {
  familiar: FamiliarKey;
  form: FamiliarForm;
  name: string;
  size: number;
  mood?: FamiliarMood;
  /** `fill` covers the parent instead of drawing a round portrait. */
  shape?: 'circle' | 'fill';
  /** Larger artwork of the same frames, for full-width scenes. */
  frames?: Record<PortraitFrame, ImageSourcePropType>;
  hint?: string;
  onReact?: (reaction: FamiliarReaction) => void;
}

const FRAMES: PortraitFrame[] = [
  'idle',
  'half',
  'closed',
  'left',
  'right',
  'smile',
  'concerned',
];
const POSES: Record<Pose, {tilt: number; stretch: number; drop: number}> = {
  rest: {tilt: 0, stretch: 0, drop: 0},
  tiltLeft: {tilt: -1, stretch: 0, drop: 0},
  tiltRight: {tilt: 1, stretch: 0, drop: 0},
  stretch: {tilt: 0, stretch: 1, drop: -0.1},
  leanIn: {tilt: 0.4, stretch: 0.7, drop: 0},
  nod: {tilt: 0, stretch: 0.2, drop: 0.16},
  duck: {tilt: 0, stretch: 0, drop: 1},
  proud: {tilt: -0.3, stretch: 1, drop: -0.16},
};

/**
 * A familiar that lives on its own and answers to touch.
 *
 * - Alone: rises into view, breathes, blinks, glances, tilts its head,
 *   stretches, does a double take, hides and peeks, smiles, dozes.
 * - Tap: greets. Keep tapping: leaps, then twirls.
 * - Hold: closes its eyes and nuzzles until released.
 * - Finger moving across it: looks at and leans towards the finger.
 * - Finger rubbing from side to side: is tickled.
 * - Mood: leans in while listening, follows the lines while reading, muses
 *   while thinking, nods along while speaking, hops when a reply is ready,
 *   shakes when something went wrong.
 *
 * With reduced motion on it stays still and only changes expression.
 */
export const FamiliarPortrait: React.FC<FamiliarPortraitProps> = ({
  familiar,
  form,
  name,
  size,
  mood = 'idle',
  shape = 'circle',
  frames: artwork,
  hint,
  onReact,
}) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const rest = RESTING_FRAME[mood];
  const [frame, setFrame] = useState<PortraitFrame>(rest);
  const [visible, setVisible] = useState(
    AppState.currentState !== 'background',
  );
  const [burst, setBurst] = useState<{id: number; gentle: boolean} | null>(
    null,
  );
  const [petting, setPetting] = useState(false);
  const [departing, setDeparting] = useState<FamiliarForm | null>(null);

  const sway = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const stretch = useRef(new Animated.Value(0)).current;
  // How far the familiar has sunk below its frame. It starts out of sight.
  const drop = useRef(
    new Animated.Value(reduceMotion || shape === 'fill' ? 0 : 1),
  ).current;
  const lift = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const lean = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const morph = useRef(new Animated.Value(0)).current;

  const shownForm = useRef(form);
  const shownMood = useRef(mood);
  const lastTouch = useRef(Date.now());
  const smileUntil = useRef(0);
  const taps = useRef(0);
  const lastTap = useRef(0);
  const width = useRef(size);
  const bursts = useRef(0);
  const lastSide = useRef(0);
  const heading = useRef(0);
  const turns = useRef(0);
  const still = !!reduceMotion || !visible;

  const scatter = useCallback(
    (gentle = false) => {
      if (!still) {
        bursts.current += 1;
        setBurst({id: bursts.current, gentle});
      }
    },
    [still],
  );

  const strike = useCallback(
    (pose: Pose) => {
      const target = still ? POSES.rest : POSES[pose];
      Animated.parallel([
        Animated.spring(tilt, {
          toValue: target.tilt,
          friction: 6,
          useNativeDriver: true,
        }),
        Animated.spring(stretch, {
          toValue: target.stretch,
          friction: 6,
          useNativeDriver: true,
        }),
        Animated.spring(drop, {
          toValue: target.drop,
          friction: 7,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [drop, still, stretch, tilt],
  );

  /** A ring of light that opens out from the portrait. */
  const ripple = useCallback(() => {
    if (still) {
      return;
    }
    ring.setValue(0);
    Animated.timing(ring, {
      toValue: 1,
      duration: 620,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => ring.setValue(0));
  }, [ring, still]);

  const leap = useCallback(
    (height: number) => {
      if (still) {
        return;
      }
      hop.setValue(0);
      Animated.sequence([
        Animated.timing(hop, {
          toValue: height,
          duration: 150,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(hop, {toValue: 0, friction: 4, useNativeDriver: true}),
      ]).start();
    },
    [hop, still],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      setVisible(state === 'active'),
    );
    return () => subscription?.remove();
  }, []);

  // The unattended performance: one short act after another.
  useEffect(() => {
    setFrame(petting ? 'closed' : rest);
    if (still || petting) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const play = (beats: Beat[]) => {
      const [beat, ...later] = beats;
      if (!beat) {
        pause();
        return;
      }
      setFrame(beat.frame);
      strike(beat.pose ?? 'rest');
      timer = setTimeout(() => play(later), beat.ms);
    };
    const pause = () => {
      setFrame(Date.now() < smileUntil.current ? 'smile' : rest);
      strike(mood === 'listening' ? 'leanIn' : 'rest');
      timer = setTimeout(
        () => {
          if (mood === 'thinking') {
            scatter(true);
          }
          play(
            nextIdleBeats(
              mood,
              Date.now() - lastTouch.current,
              Math.random(),
              Math.random(),
            ),
          );
        },
        mood === 'reading' || mood === 'speaking'
          ? 160 + Math.random() * 380
          : mood === 'thinking'
            ? 900 + Math.random() * 700
            : 1300 + Math.random() * 1900,
      );
    };
    pause();
    return () => clearTimeout(timer);
  }, [still, petting, rest, mood, familiar, form, scatter, strike]);

  // A finished reply earns a hop; trouble gets a worried shake.
  useEffect(() => {
    const previous = shownMood.current;
    shownMood.current = mood;
    if (previous === mood || still) {
      return;
    }
    if (
      (previous === 'thinking' || previous === 'speaking') &&
      mood === 'idle'
    ) {
      smileUntil.current = Date.now() + 1800;
      setFrame('smile');
      leap(0.7);
      scatter();
      ripple();
    } else if (mood === 'concerned') {
      Animated.sequence(
        [1, -1, 0.6, 0].map(toValue =>
          Animated.timing(lean, {toValue, duration: 80, useNativeDriver: true}),
        ),
      ).start();
    }
  }, [leap, lean, mood, ripple, scatter, still]);

  useEffect(() => {
    if (still) {
      sway.setValue(0);
      return;
    }
    const duration = petting ? 620 : mood === 'thinking' ? 1500 : 2300;
    const breathe = Animated.loop(
      Animated.sequence(
        [1, -1].map(toValue =>
          Animated.timing(sway, {
            toValue,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    breathe.start();
    return () => breathe.stop();
  }, [mood, petting, still, sway]);

  useEffect(() => {
    const previous = shownForm.current;
    shownForm.current = form;
    if (previous === form || still) {
      return;
    }
    setDeparting(previous);
    scatter();
    ripple();
    morph.setValue(0);
    const change = Animated.timing(morph, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    });
    change.start(() => setDeparting(null));
    return () => change.stop();
  }, [form, morph, ripple, scatter, still]);

  const respond = useCallback(
    (reaction: FamiliarReaction) => {
      ReactNativeHapticFeedback.trigger(
        reaction === 'pet' ? 'soft' : 'impactLight',
      );
      onReact?.(reaction);
    },
    [onReact],
  );

  const tapped = useCallback(() => {
    const now = Date.now();
    taps.current = now - lastTap.current < COMBO_MS ? taps.current + 1 : 1;
    lastTap.current = now;
    lastTouch.current = now;
    smileUntil.current = now + 1600;
    setFrame('smile');
    const reaction = reactionForTap(taps.current);
    leap(reaction === 'greet' ? 0.45 : 1);
    if (reaction === 'twirl' && !still) {
      spin.setValue(0);
      Animated.timing(spin, {
        toValue: 1,
        duration: 620,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start(() => spin.setValue(0));
    }
    scatter();
    respond(reaction);
  }, [leap, respond, scatter, spin, still]);

  const held = useCallback(() => {
    lastTouch.current = Date.now();
    setPetting(true);
    strike('leanIn');
    scatter();
    respond('pet');
  }, [respond, scatter, strike]);

  const released = useCallback(() => {
    lastTouch.current = Date.now();
    turns.current = 0;
    heading.current = 0;
    for (const value of [lean, lift]) {
      Animated.spring(value, {
        toValue: 0,
        friction: 4,
        useNativeDriver: true,
      }).start();
    }
    if (petting) {
      smileUntil.current = Date.now() + 1600;
      setPetting(false);
    }
  }, [lean, lift, petting]);

  const followed = useCallback(
    (event: GestureResponderEvent) => {
      if (petting) {
        return;
      }
      const reach = width.current || 1;
      const place = (at: number) =>
        Math.max(-1, Math.min(1, (at / reach) * 2 - 1));
      const side = place(event.nativeEvent.locationX);
      const change = Math.sign(side - lastSide.current);
      if (Math.abs(side - lastSide.current) > 0.12) {
        if (change !== 0 && change !== heading.current) {
          heading.current = change;
          turns.current += 1;
          if (turns.current === TICKLE_TURNS) {
            smileUntil.current = Date.now() + 1800;
            scatter();
            respond('tickle');
          }
        }
        lastSide.current = side;
      }
      lastTouch.current = Date.now();
      setFrame(
        turns.current >= TICKLE_TURNS
          ? 'smile'
          : side < -0.25
            ? 'left'
            : side > 0.25
              ? 'right'
              : 'idle',
      );
      if (!still) {
        lean.setValue(side);
        lift.setValue(place(event.nativeEvent.locationY));
      }
    },
    [lean, lift, petting, respond, scatter, still],
  );

  const frames = artwork ?? familiarFrames[familiar][form];
  const unit = size / 90;
  const circle = shape === 'circle';
  const breath = sway.interpolate({
    inputRange: [-1, 1],
    outputRange: [-unit, unit],
  });
  // A round portrait jumps out of its place; a full scene only bobs inside.
  const jump = hop.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -unit * (circle ? 12 : 3)],
  });
  const rise = circle ? breath : Animated.add(breath, jump);
  const height = Animated.add(
    drop.interpolate({
      inputRange: [-1, 1],
      outputRange: circle ? [-size * 0.62, size * 0.62] : [-unit * 5, unit * 5],
    }),
    lift.interpolate({inputRange: [-1, 1], outputRange: [-unit * 4, unit * 4]}),
  );
  const degrees = Animated.add(
    Animated.add(
      sway.interpolate({
        inputRange: [-1, 1],
        outputRange: petting ? [-2.6, 2.6] : [-0.7, 0.7],
      }),
      tilt.interpolate({inputRange: [-1, 1], outputRange: [-5, 5]}),
    ),
    Animated.add(
      lean.interpolate({inputRange: [-1, 1], outputRange: [-4, 4]}),
      spin.interpolate({inputRange: [0, 1], outputRange: [0, 360]}),
    ),
  );

  return (
    <Animated.View
      style={
        circle
          ? {width: size, height: size, transform: [{translateY: jump}]}
          : styles.fill
      }
      onLayout={event => {
        width.current = event.nativeEvent.layout.width;
      }}>
      {circle ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: theme.colors.accent.rose,
              opacity: ring.interpolate({
                inputRange: [0, 0.05, 1],
                outputRange: [0, 0.8, 0],
              }),
              transform: [
                {
                  scale: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.42],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      <Pressable
        testID={`familiar-portrait-${familiar}-${form}`}
        accessibilityRole="imagebutton"
        accessibilityLabel={name}
        accessibilityHint={hint}
        delayLongPress={320}
        onPress={tapped}
        onLongPress={held}
        onPressOut={released}
        onTouchMove={followed}
        style={[
          styles.frame,
          {backgroundColor: theme.colors.accent.wine},
          circle
            ? {
                borderRadius: size / 2,
                borderWidth: size > 80 ? 3 : 2,
                borderColor: theme.colors.accent.rose,
              }
            : null,
        ]}>
        <Animated.View
          // Touch positions are read against the portrait, not the artwork.
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                {translateY: Animated.add(rise, height)},
                {
                  translateX: lean.interpolate({
                    inputRange: [-1, 1],
                    outputRange: [-unit * 4, unit * 4],
                  }),
                },
                {
                  rotate: degrees.interpolate({
                    inputRange: [-360, 360],
                    outputRange: ['-360deg', '360deg'],
                  }),
                },
                {
                  scale: stretch.interpolate({
                    inputRange: [0, 1],
                    outputRange: circle ? [1.08, 1.14] : [1.03, 1.08],
                  }),
                },
              ],
            },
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
      {circle && !still && (mood === 'thinking' || mood === 'reading') ? (
        <ThinkingOrbit familiar={familiar} size={size} />
      ) : null}
      {burst && (
        <FamiliarSparks
          key={burst.id}
          familiar={familiar}
          form={form}
          size={size}
          gentle={burst.gentle}
          onEnd={() => setBurst(null)}
        />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  fill: {flex: 1, alignSelf: 'stretch'},
  frame: {flex: 1, overflow: 'hidden'},
  image: {width: '100%', height: '100%'},
});
