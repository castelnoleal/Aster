import React from 'react';
import {Image} from 'react-native';

import {familiarFrames} from '../../../assets/familiars';
import {useTheme} from '../../../hooks';
import type {OnboardingPalKey} from '../../../store/onboarding/onboardingPals';
import {FAMILIAR_DEFINITIONS, FAMILIAR_KEYS} from '../../../utils/familiars';

/** Round portrait of a built-in familiar. */
export function FamiliarCrest({
  kind,
  size = 96,
}: {
  kind: OnboardingPalKey;
  size?: number;
}) {
  const {colors} = useTheme();
  const key =
    FAMILIAR_KEYS.find(name => FAMILIAR_DEFINITIONS[name] === kind) ?? 'vesper';
  return (
    <Image
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      source={familiarFrames[key].light.idle}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: size > 80 ? 3 : 2,
        borderColor: colors.accent.rose,
        backgroundColor: colors.accent.wine,
      }}
    />
  );
}
