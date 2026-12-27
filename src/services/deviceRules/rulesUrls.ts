import {Platform} from 'react-native';
import {DEVICE_RULES_BASE_URL} from '@env';

// The advisory rules serve one file per platform. iPadOS reports as 'ios', so
// the iOS rules file covers iPad too. Null when no host is configured: Aster
// then uses the bundled rules and makes no request at startup.
export const getRulesUrl = (
  platform: 'ios' | 'android' = Platform.OS as 'ios' | 'android',
): string | null =>
  DEVICE_RULES_BASE_URL
    ? `${DEVICE_RULES_BASE_URL}/rules.${platform}.v2.json`
    : null;
