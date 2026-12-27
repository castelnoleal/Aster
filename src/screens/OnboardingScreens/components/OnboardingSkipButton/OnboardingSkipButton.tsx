import React from 'react';
import {Pressable, Text} from 'react-native';

import {useTheme} from '../../../../hooks';
import {createStyles} from './styles';

export type OnboardingSkipButtonProps = {
  label: string;
  onPress: () => void;
  /** Label colour when it sits over artwork. */
  color?: string;
};

export const OnboardingSkipButton: React.FC<OnboardingSkipButtonProps> = ({
  label,
  onPress,
  color,
}) => {
  const theme = useTheme();
  const styles = createStyles(theme);
  return (
    <Pressable
      testID="onboarding-skip"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.root}>
      <Text style={[styles.label, color ? {color} : null]}>{label}</Text>
    </Pressable>
  );
};
