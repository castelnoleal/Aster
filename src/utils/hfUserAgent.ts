import DeviceInfo from 'react-native-device-info';

/**
 * User-Agent for outbound Hugging Face requests (API + model downloads).
 * Identifies Aster itself, not the project it derives from.
 */
export const hfUserAgent = (): string =>
  `Aster/${DeviceInfo.getVersion()} (com.castelnoleal.asterai)`;
