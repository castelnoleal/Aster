import * as Keychain from 'react-native-keychain';

const service = (name: string) => `aster-connection-${name}`;

/** Connection secrets live in the Android Keystore, never in app storage. */
export async function readSecret<T>(name: string): Promise<T | undefined> {
  try {
    const stored = await Keychain.getGenericPassword({service: service(name)});
    return stored ? (JSON.parse(stored.password) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function writeSecret(name: string, value: unknown): Promise<void> {
  await Keychain.setGenericPassword('aster', JSON.stringify(value), {
    service: service(name),
  });
}

export async function clearSecret(name: string): Promise<void> {
  await Keychain.resetGenericPassword({service: service(name)});
}
