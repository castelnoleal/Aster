import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../../../hooks';
import type {OnboardingPalKey} from '../../../store/onboarding/onboardingPals';

const creatures = {pip: '🦊', codie: '🐉', sage: '🦁', echo: '🎭', muse: '🐦‍🔥'};
export function FamiliarCrest({
  kind,
  size = 76,
}: {
  kind: OnboardingPalKey;
  size?: number;
}) {
  const {colors} = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.seal,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primaryContainer,
          borderColor: colors.secondary,
        },
      ]}>
      <Text allowFontScaling={false} style={{fontSize: size * 0.49}}>
        {creatures[kind]}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  seal: {alignItems: 'center', justifyContent: 'center', borderWidth: 2},
});
