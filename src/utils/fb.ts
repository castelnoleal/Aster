import {
  APPCHECK_DEBUG_TOKEN_ANDROID,
  APPCHECK_DEBUG_TOKEN_IOS,
  FIREBASE_FUNCTIONS_URL,
} from '@env';

// Track initialization status
let isAppCheckInitialized = false;
let appCheckInstance: any;

export const initializeAppCheck = async () => {
  if (isAppCheckInitialized) {
    return;
  }

  try {
    // Offline previews have no Firebase backend or default native app.
    // Do not load the optional App Check module at application startup.
    if (!FIREBASE_FUNCTIONS_URL) {
      throw new Error(
        'Firebase services are unavailable in this offline build',
      );
    }
    const {getApp} = await import('@react-native-firebase/app');
    const app = getApp();
    if (!app) {
      throw new Error('Firebase app is not initialized');
    }

    // Skip App Check initialization if debug tokens are not configured in dev mode
    if (
      __DEV__ &&
      (!APPCHECK_DEBUG_TOKEN_ANDROID || !APPCHECK_DEBUG_TOKEN_IOS)
    ) {
      console.warn(
        'Firebase App Check debug tokens not configured - skipping initialization in dev mode',
      );
      return;
    }

    const {
      ReactNativeFirebaseAppCheckProvider,
      initializeAppCheck: fbInitializeAppCheck,
    } = await import('@react-native-firebase/app-check');
    const rnfbProvider = new ReactNativeFirebaseAppCheckProvider();

    rnfbProvider.configure({
      android: {
        provider: __DEV__ ? 'debug' : 'playIntegrity',
        debugToken: APPCHECK_DEBUG_TOKEN_ANDROID,
      },
      apple: {
        provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback',
        debugToken: APPCHECK_DEBUG_TOKEN_IOS,
      },
    });
    appCheckInstance = await fbInitializeAppCheck(app, {
      provider: rnfbProvider,
      isTokenAutoRefreshEnabled: true,
    });

    isAppCheckInitialized = true;
  } catch (error) {
    console.error('Failed to initialize Firebase App Check:', error);
    throw error;
  }
};

// Get a fresh App Check token
export const getAppCheckToken = async () => {
  try {
    const {token} = await appCheckInstance.getToken();
    return token;
  } catch (error) {
    console.error('Failed to get App Check token:', error);
    throw error;
  }
};
