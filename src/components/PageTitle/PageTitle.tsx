import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';

/** The serif title that opens each page, under the plain header bar. */
export const PageTitle: React.FC<{title: string; subtitle?: string}> = ({
  title,
  subtitle,
}) => {
  const {colors, typography} = useTheme();
  return (
    <View style={styles.root}>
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
  title: {fontSize: 30, lineHeight: 38, letterSpacing: -0.6},
  subtitle: {fontSize: 15, lineHeight: 22},
});
