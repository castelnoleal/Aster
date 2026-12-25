import React from 'react';
import {StyleSheet, View} from 'react-native';
import {RadioButton} from 'react-native-paper';

interface ChoiceListProps {
  value: string;
  options: Array<{value: string; label: string}>;
  onChange: (value: string) => void;
}

/** Radio rows; an empty value means "none". */
export const ChoiceList: React.FC<ChoiceListProps> = ({
  value,
  options,
  onChange,
}) => (
  <RadioButton.Group value={value} onValueChange={onChange}>
    <View>
      {options.map(option => (
        <RadioButton.Item
          key={option.value}
          testID={`choice-${option.value || 'none'}`}
          value={option.value}
          label={option.label}
          style={styles.item}
        />
      ))}
    </View>
  </RadioButton.Group>
);

const styles = StyleSheet.create({
  item: {paddingHorizontal: 0, paddingVertical: 2},
});
