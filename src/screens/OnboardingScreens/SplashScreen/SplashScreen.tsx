import React, {useContext} from 'react';
import {Image, View} from 'react-native';
import {Text} from 'react-native-paper';
import {useNavigation} from '@react-navigation/native';

import {useTheme} from '../../../hooks';
import {L10nContext} from '../../../utils';
import {ROUTES} from '../../../utils/navigationConstants';
import {createStyles} from './styles';

const SPLASH_MIN_DWELL_MS = 900;

/**
 * First-run splash. Vesper sits exactly where Android's launch screen drew
 * her, so only the name appears to arrive.
 */
export const SplashScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const theme = useTheme();
  const styles = createStyles(theme);
  const l10n = useContext(L10nContext);

  React.useEffect(() => {
    const t = setTimeout(() => {
      navigation.replace(ROUTES.ONBOARDING.STEP_1);
    }, SPLASH_MIN_DWELL_MS);
    return () => clearTimeout(t);
  }, [navigation]);

  return (
    <View testID="onboarding-splash" style={styles.root}>
      <Image
        source={require('../../../assets/onboarding/splash-vesper.webp')}
        style={styles.portrait}
        accessibilityLabel={l10n.onboarding.splash.brand}
        accessibilityRole="image"
      />
      <Text style={styles.name}>{l10n.onboarding.splash.brand}</Text>
    </View>
  );
};
