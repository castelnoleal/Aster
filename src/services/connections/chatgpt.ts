import {Linking} from 'react-native';

import {v4 as uuidv4} from 'uuid';

import {fetchWithTimeout} from '../../api/http';
import {randomBytes, sha256, toBase64Url} from '../../utils/sha256';

import {verifyIdToken} from './idToken';
import {openLoopbackCallback} from './loopback';
import {clearSecret, readSecret, writeSecret} from './secrets';

/**
 * Sign in with ChatGPT, with the user's own plan paying for replies.
 * https://developers.openai.com/siwc/token-sharing-open-source
 *
 * OpenAI documents this for open-source and locally hosted apps that call it
 * from the user's own device, with no developer key. Aster runs locally but is
 * not open source, so this stays a beta until OpenAI confirms it:
 * https://openai.com/form/sign-in-with-chatgpt-interest
 */
const ISSUER = 'https://auth.openai.com';
const AUTHORIZE = `${ISSUER}/api/accounts/authorize`;
const TOKEN = `${ISSUER}/api/accounts/oauth/token`;
const JWKS = `${ISSUER}/.well-known/jwks.json`;
const DISCOVERY = `${ISSUER}/.well-known/openid-configuration`;
const RESOURCE = 'https://api.openai.com/v1';
const FIRST_CLIENT = 'dynamic_agent_client';
const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;
const SECRET = 'chatgpt';
const HOST_SECRET = 'chatgpt-host';
const TIMEOUT = {timeoutMs: 30000};

export const CHATGPT_USAGE_URL = 'https://chatgpt.com/#settings/Usage';

interface ChatGptRecord {
  clientId: string;
  subject: string;
  email?: string;
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
}

export type ChatGptErrorKind =
  | 'cancelled'
  | 'no_plan'
  | 'signed_out'
  | 'failed';

export class ChatGptError extends Error {
  constructor(
    readonly kind: ChatGptErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ChatGptError';
  }
}

const form = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

async function requestToken(fields: Record<string, string>): Promise<any> {
  const response = await fetchWithTimeout(
    TOKEN,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: form(fields),
    },
    TIMEOUT,
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ChatGptError(
      body?.error === 'invalid_grant' ? 'signed_out' : 'failed',
      'ChatGPT sign-in was not accepted',
    );
  }
  return body;
}

async function hostId(): Promise<string> {
  const saved = await readSecret<string>(HOST_SECRET);
  if (saved) {
    return saved;
  }
  const created = `urn:uuid:${uuidv4()}`;
  await writeSecret(HOST_SECRET, created);
  return created;
}

let current: ChatGptRecord | undefined;
let refreshing: Promise<string> | undefined;
let pendingClose: (() => void) | undefined;

async function record(): Promise<ChatGptRecord | undefined> {
  current ??= await readSecret<ChatGptRecord>(SECRET);
  return current;
}

async function save(next: ChatGptRecord): Promise<void> {
  current = next;
  await writeSecret(SECRET, next);
}

const forget = async () => {
  current = undefined;
  await clearSecret(SECRET);
};

export const cancelChatGptSignIn = () => pendingClose?.();

/** Opens the browser and resolves once the plan is connected. */
export async function signInToChatGpt(): Promise<{email?: string}> {
  cancelChatGptSignIn();
  const state = toBase64Url(randomBytes(24));
  const nonce = toBase64Url(randomBytes(24));
  const verifier = toBase64Url(randomBytes(48));
  const callback = await openLoopbackCallback(state);
  pendingClose = callback.close;
  try {
    const query = form({
      client_id: FIRST_CLIENT,
      agent_name_hint: 'Aster',
      ext_agent_host_id: await hostId(),
      response_type: 'code',
      redirect_uri: callback.redirectUri,
      scope: SCOPES,
      resource: RESOURCE,
      state,
      nonce,
      code_challenge_method: 'S256',
      code_challenge: toBase64Url(sha256(verifier)),
    });
    await Linking.openURL(`${AUTHORIZE}?${query}`);
    const params = await callback.result.catch(() => {
      throw new ChatGptError('cancelled', 'Sign-in was not finished');
    });
    const code = params.get('code');
    const clientId = params.get('client_id');
    if (params.get('error') || !code) {
      throw new ChatGptError('cancelled', 'Sign-in was not approved');
    }
    if (!clientId || clientId === FIRST_CLIENT) {
      throw new ChatGptError('failed', 'ChatGPT did not finish registration');
    }
    const token = await requestToken({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      code_verifier: verifier,
      redirect_uri: callback.redirectUri,
      resource: RESOURCE,
    });
    const keys = await (await fetchWithTimeout(JWKS, {}, TIMEOUT)).json();
    const claims = verifyIdToken(token.id_token, keys.keys ?? [], {
      issuer: ISSUER,
      audience: clientId,
      nonce,
    });
    if (
      !String(token.scope ?? '')
        .split(' ')
        .includes(PLAN_SCOPE)
    ) {
      throw new ChatGptError('no_plan', 'Plan usage was not allowed');
    }
    await save({
      clientId,
      subject: claims.sub,
      email: claims.email,
      idToken: token.id_token,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + (token.expires_in ?? 3600) * 1000,
      scope: token.scope,
    });
    return {email: claims.email};
  } catch (error) {
    throw error instanceof ChatGptError
      ? error
      : new ChatGptError('failed', (error as Error).message);
  } finally {
    callback.close();
    pendingClose = undefined;
  }
}

async function refresh(from: ChatGptRecord): Promise<string> {
  try {
    const token = await requestToken({
      grant_type: 'refresh_token',
      client_id: from.clientId,
      refresh_token: from.refreshToken,
    });
    // A sign-out while this was in flight wins.
    if (current !== from) {
      throw new ChatGptError('signed_out', 'Signed out of ChatGPT');
    }
    await save({
      ...from,
      accessToken: token.access_token,
      refreshToken: token.refresh_token ?? from.refreshToken,
      idToken: token.id_token ?? from.idToken,
      expiresAt: Date.now() + (token.expires_in ?? 3600) * 1000,
      scope: token.scope ?? from.scope,
    });
    return token.access_token;
  } catch (error) {
    if (
      error instanceof ChatGptError &&
      error.kind === 'signed_out' &&
      current === from
    ) {
      await forget();
    }
    throw error;
  }
}

/** A token good for the next minute at least, renewed once however many ask. */
export async function chatGptAccessToken(): Promise<string> {
  const saved = await record();
  if (!saved) {
    throw new ChatGptError(
      'signed_out',
      'Connect ChatGPT again in Connections to keep using your plan.',
    );
  }
  if (saved.expiresAt - Date.now() > 60_000) {
    return saved.accessToken;
  }
  refreshing ??= refresh(saved).finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

export const isChatGptConnected = async () => !!(await record());

/** Tells OpenAI to drop the grant, then forgets it here either way. */
export async function signOutOfChatGpt(): Promise<void> {
  const saved = await record();
  await forget();
  if (!saved) {
    return;
  }
  try {
    const discovery = await (
      await fetchWithTimeout(DISCOVERY, {}, TIMEOUT)
    ).json();
    const endpoint = discovery.revocation_endpoint;
    if (typeof endpoint === 'string' && endpoint.startsWith(`${ISSUER}/`)) {
      await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/x-www-form-urlencoded'},
          body: form({
            token: saved.refreshToken,
            token_type_hint: 'refresh_token',
            client_id: saved.clientId,
          }),
        },
        TIMEOUT,
      );
    }
  } catch {
    // Already forgotten on this phone; ChatGPT settings can disconnect it too.
  }
}
