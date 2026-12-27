import React, {useEffect, useRef, useState} from 'react';
import {Animated, Pressable, StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';
import {useReducedMotion} from 'react-native-reanimated';

import {useTheme} from '../../hooks/useTheme';
import {AsterIcon, type AsterIconName} from '../AsterIcon';
import {Arrive, Press} from '../Motion';

interface PanelProps {
  title: string;
  /** Small capitals over the title. */
  kicker?: string;
  icon?: AsterIconName;
  note?: string;
  /** A short word beside the title, such as Beta. */
  badge?: string;
  testID?: string;
  /** Place on the page, so panels arrive one after another. */
  order?: number;
  children?: React.ReactNode;
}

const usePanelLook = () => {
  const {colors, typography} = useTheme();
  return {
    colors,
    frame: {backgroundColor: colors.surface, borderColor: colors.outline},
    title: {
      fontFamily: typography.headlineH1.fontFamily,
      color: colors.onSurface,
    },
    quiet: {color: colors.onSurfaceVariant},
  };
};

const Head: React.FC<
  Pick<PanelProps, 'title' | 'kicker' | 'icon' | 'note' | 'badge'>
> = ({title, kicker, icon, note, badge}) => {
  const look = usePanelLook();
  return (
    <View style={styles.head}>
      {kicker ? (
        <Text style={[styles.kicker, look.quiet]}>{kicker}</Text>
      ) : null}
      <View style={styles.titleRow}>
        {icon ? (
          <AsterIcon name={icon} size={18} color={look.colors.onSurface} />
        ) : null}
        <Text accessibilityRole="header" style={[styles.title, look.title]}>
          {title}
        </Text>
        {badge ? (
          <Text
            style={[
              styles.badge,
              {
                backgroundColor: look.colors.accent.rose,
                color: look.colors.accent.onRose,
              },
            ]}>
            {badge}
          </Text>
        ) : null}
      </View>
      {note ? <Text style={[styles.note, look.quiet]}>{note}</Text> : null}
    </View>
  );
};

/** One card of a page: a serif title, a quiet line, and its controls. */
export const Panel: React.FC<PanelProps> = ({
  testID,
  order = 0,
  children,
  ...head
}) => {
  const look = usePanelLook();
  return (
    <Arrive
      testID={testID}
      delay={Math.min(order, 8) * 45}
      y={14}
      duration={320}
      style={[styles.panel, look.frame]}>
      <Head {...head} />
      {children}
    </Arrive>
  );
};

/** A panel whose controls stay folded away until its title is touched. */
export const Fold: React.FC<PanelProps & {startsOpen?: boolean}> = ({
  testID,
  order = 0,
  startsOpen = false,
  children,
  ...head
}) => {
  const look = usePanelLook();
  const still = useReducedMotion();
  const [open, setOpen] = useState(startsOpen);
  const turn = useRef(new Animated.Value(startsOpen ? 1 : 0)).current;
  useEffect(() => {
    const move = Animated.timing(turn, {
      toValue: open ? 1 : 0,
      duration: still ? 0 : 200,
      useNativeDriver: true,
    });
    move.start();
    return () => move.stop();
  }, [open, still, turn]);
  return (
    <Arrive
      testID={testID}
      delay={Math.min(order, 8) * 45}
      y={14}
      duration={320}
      style={[styles.panel, look.frame]}>
      <Pressable
        testID={testID ? `${testID}-toggle` : undefined}
        accessibilityRole="button"
        accessibilityState={{expanded: open}}
        onPress={() => setOpen(!open)}
        style={styles.fold}>
        <View style={styles.grow}>
          <Head {...head} />
        </View>
        <Animated.View
          style={{
            transform: [
              {
                rotate: turn.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '180deg'],
                }),
              },
            ],
          }}>
          <AsterIcon
            name="down"
            size={18}
            color={look.colors.onSurfaceVariant}
          />
        </Animated.View>
      </Pressable>
      {open ? (
        <Arrive y={-6} duration={200}>
          {children}
        </Arrive>
      ) : null}
    </Arrive>
  );
};

/** One line that leads somewhere, with a chevron. */
export const PanelRow: React.FC<{
  label: string;
  value?: string;
  icon?: AsterIconName;
  onPress: () => void;
  testID?: string;
}> = ({label, value, icon, onPress, testID}) => {
  const {colors} = usePanelLook();
  return (
    <Press
      testID={testID}
      accessibilityRole="button"
      depth={0.985}
      onPress={onPress}
      style={[
        styles.row,
        {borderColor: colors.outline, backgroundColor: colors.accent.field},
      ]}>
      {icon ? (
        <AsterIcon name={icon} size={18} color={colors.onSurface} />
      ) : null}
      <View style={styles.grow}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value ? (
          <Text style={[styles.rowValue, {color: colors.onSurfaceVariant}]}>
            {value}
          </Text>
        ) : null}
      </View>
      <AsterIcon name="forward" size={16} color={colors.onSurfaceVariant} />
    </Press>
  );
};

const styles = StyleSheet.create({
  panel: {borderWidth: 1, borderRadius: 16, padding: 20, gap: 14},
  head: {gap: 6},
  kicker: {
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  titleRow: {flexDirection: 'row', alignItems: 'center', gap: 9},
  title: {flexShrink: 1, fontSize: 24, lineHeight: 31, letterSpacing: -0.6},
  badge: {
    fontSize: 12,
    lineHeight: 17,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  note: {fontSize: 15, lineHeight: 22},
  fold: {flexDirection: 'row', alignItems: 'center', gap: 12},
  grow: {flex: 1},
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  rowLabel: {fontSize: 15, lineHeight: 21},
  rowValue: {fontSize: 13, lineHeight: 18},
});
