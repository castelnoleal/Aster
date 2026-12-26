import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';

import AsterMark from '../../assets/aster-mark.svg';
import {useTheme} from '../../hooks';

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
          styles.title,
          {
            color: theme.colors.onBackground,
            fontFamily: theme.typography.headlineH1.fontFamily,
          },
        ]}>
        {title}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1},
  title: {fontSize: 23, lineHeight: 30, flexShrink: 1},
});
