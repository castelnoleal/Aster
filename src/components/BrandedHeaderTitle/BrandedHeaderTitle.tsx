import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';

import AsterMark from '../../assets/aster-mark.svg';
import {useTheme} from '../../hooks';
import {fontStyles} from '../../utils/theme';

/** Page title beside the Aster mark, matching the chat header. */
export const BrandedHeaderTitle: React.FC<{title: string}> = ({title}) => {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <AsterMark width={23} height={23} />
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={[
          fontStyles.semibold,
          styles.title,
          {color: theme.colors.onBackground},
        ]}>
        {title}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1},
  title: {fontSize: 17, lineHeight: 24, letterSpacing: 0, flexShrink: 1},
});
