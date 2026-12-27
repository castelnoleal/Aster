import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';
import {AsterIcon} from '../AsterIcon';

/** The serif title that opens each page, under the plain header bar. */
export const PageTitle: React.FC<{
  title: string;
  subtitle?: string;
  /** The page this one was opened from. */
  back?: {label: string; onPress: () => void};
  /** A control that belongs to the whole page. */
  action?: React.ReactNode;
}> = ({title, subtitle, back, action}) => {
  const {colors, typography} = useTheme();
  return (
    <View style={styles.root}>
      {back ? (
        <Pressable
          testID="page-back"
          accessibilityRole="button"
          hitSlop={10}
          onPress={back.onPress}
          style={styles.back}>
          <AsterIcon name="back" size={15} color={colors.onSurfaceVariant} />
          <Text style={[styles.backText, {color: colors.onSurfaceVariant}]}>
            {back.label}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.row}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            {
              color: colors.onBackground,
              fontFamily: typography.headlineH1.fontFamily,
            },
          ]}>
          {title}
        </Text>
        {action}
      </View>
      {subtitle ? (
        <Text style={[styles.subtitle, {color: colors.onSurfaceVariant}]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {gap: 4},
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    minHeight: 32,
  },
  backText: {fontSize: 14, lineHeight: 20},
  row: {flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42},
  title: {flex: 1, fontSize: 30, lineHeight: 38, letterSpacing: -1},
  subtitle: {fontSize: 15, lineHeight: 22},
});
