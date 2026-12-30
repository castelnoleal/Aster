import {Linking} from 'react-native';

import {fetchWithTimeout} from '../../api/http';
import {randomBytes, sha256, toHex} from '../../utils/sha256';

import {clearSecret, readSecret, writeSecret} from './secrets';

const COMMUNITY = 'https://instapped.com/community';
const SECRET = 'instapped';
const PENDING = 'instapped-pending';

export interface InstappedAccount {
  name: string;
  builderAccess?: 'read' | 'write';
  apps: {id: string; name: string}[];
}

export class InstappedError extends Error {
  constructor(readonly kind: 'expired' | 'wrong_code' | 'failed') {
    super(kind);
    this.name = 'InstappedError';
  }
}

/**
 * Opens instApped's own sign-in page (Google or email). It hands back a code
 * that only works together with the verifier kept on this phone. The short
 * code lets the user match the page to this request.
 */
export async function beginInstappedSignIn(): Promise<string> {
  const verifier = toHex(randomBytes(32));
  const challenge = toHex(sha256(verifier));
  await writeSecret(PENDING, verifier);
  await Linking.openURL(
    `${COMMUNITY}/aster-connect#challenge=${challenge}&edition=Aster&builder=1`,
  );
  return challenge.slice(0, 8);
}

async function load(
  grant: string,
  verifier: string,
): Promise<InstappedAccount> {
  const response = await fetchWithTimeout(
    `${COMMUNITY}/api/aster/account`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${grant}`,
      },
      body: JSON.stringify({verifier}),
    },
    {timeoutMs: 20000},
  );
  if (response.status === 401 || response.status === 403) {
    throw new InstappedError(
      response.status === 401 ? 'expired' : 'wrong_code',
    );
  }
  if (!response.ok) {
    throw new InstappedError('failed');
  }
  const body = await response.json();
  return {
    name: String(body.name ?? ''),
    builderAccess:
      body.builderAccess === 'write' || body.builderAccess === 'read'
        ? body.builderAccess
        : undefined,
    apps: Array.isArray(body.apps)
      ? body.apps.map((app: any) => ({
          id: String(app.id),
          name: String(app.name),
        }))
      : [],
  };
}

export async function finishInstappedSignIn(
  code: string,
): Promise<InstappedAccount> {
  const verifier = await readSecret<string>(PENDING);
  const grant = code.trim();
  if (!verifier || !/^[\w.~+/=-]{20,4000}$/.test(grant)) {
    throw new InstappedError('wrong_code');
  }
  const account = await load(grant, verifier);
  await writeSecret(SECRET, {grant, verifier});
  await clearSecret(PENDING);
  return account;
}

/** Reads the account again, or undefined when nobody is signed in. */
export async function refreshInstappedAccount(): Promise<
  InstappedAccount | undefined
> {
  const saved = await readSecret<{grant: string; verifier: string}>(SECRET);
  return saved ? load(saved.grant, saved.verifier) : undefined;
}

export const signOutOfInstapped = async () => {
  await clearSecret(SECRET);
  await clearSecret(PENDING);
};

export async function callInstappedBuilder(
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const saved = await readSecret<{grant: string; verifier: string}>(SECRET);
  if (!saved) throw new Error('Connect your instApped account again.');
  const response = await fetchWithTimeout(
    `${COMMUNITY}/api/aster/tools`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${saved.grant}`,
      },
      body: JSON.stringify({verifier: saved.verifier, name, args}),
    },
    {timeoutMs: 30000},
  );
  if (!response.ok)
    throw new Error(
      'instApped operation failed (' +
        response.status +
        '). Reconnect if access expired or is not permitted.',
    );
  const result = await response.json();
  const text = Array.isArray(result.content)
    ? result.content.map((part: any) => String(part.text ?? '')).join('\n')
    : '';
  if (result.isError || !text)
    throw new Error(text || 'Unexpected instApped response.');
  return text;
}
