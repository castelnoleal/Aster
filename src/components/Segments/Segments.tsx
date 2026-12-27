import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Text} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';
import {fontStyles} from '../../utils/theme';
import {Press} from '../Motion';

/** The rounded choice used for thinking depth, for any short list. */
export const Segments: React.FC<{
  value: string;
  options: Array<{
    value: string;
    label: string;
    disabled?: boolean;
    testID?: string;
  }>;
  onChange: (value: string) => void;
  testID?: string;
}> = ({value, options, onChange, testID}) => {
  const {colors} = useTheme();
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      style={[
        styles.track,
        {backgroundColor: colors.accent.field, borderColor: colors.outline},
      ]}>
      {options.map(option => {
        const on = option.value === value;
        return (
          <Press
            key={option.value}
            testID={option.testID}
            accessibilityRole="radio"
            accessibilityState={{checked: on, disabled: option.disabled}}
            disabled={option.disabled}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              on && {backgroundColor: colors.accent.rose},
              option.disabled && styles.off,
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                on && fontStyles.bold,
                {color: on ? colors.accent.onRose : colors.onSurface},
              ]}>
              {option.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  track: {flexDirection: 'row', borderWidth: 1, borderRadius: 22, padding: 3},
  option: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    paddingHorizontal: 8,
  },
  off: {opacity: 0.4},
  label: {fontSize: 14, lineHeight: 20},
});
