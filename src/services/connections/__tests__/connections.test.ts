import {createHash, generateKeyPairSync, sign} from 'crypto';
import {EventEmitter} from 'events';
import {Linking} from 'react-native';
import * as Keychain from 'react-native-keychain';
import TcpSocket from 'react-native-tcp-socket';

import {randomBytes, sha256, toBase64Url, toHex} from '../../../utils/sha256';
import {
  chatGptAccessToken,
  isChatGptConnected,
  signInToChatGpt,
  signOutOfChatGpt,
} from '../chatgpt';
import {cleanRepoPath, proposeGitHubChange} from '../github';
import {verifyIdToken} from '../idToken';
import {beginInstappedSignIn, finishInstappedSignIn} from '../instapped';

const {publicKey, privateKey} = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const jwk = {...(publicKey.export({format: 'jwk'}) as any), kid: 'k1'};

const idToken = (claims: object, alg = 'RS256') => {
  const body = [
    toBase64Url(JSON.stringify({alg, kid: 'k1'})),
    toBase64Url(JSON.stringify(claims)),
  ].join('.');
  return `${body}.${sign('sha256', Buffer.from(body), privateKey).toString('base64url')}`;
};

const vault = new Map<string, string>();
const fetchMock = jest.fn();
const json = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

beforeEach(() => {
  vault.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as any;
  (Keychain.setGenericPassword as jest.Mock).mockImplementation(
    async (_u, password, {service}) => vault.set(service, password),
  );
  (Keychain.getGenericPassword as jest.Mock).mockImplementation(
    async ({service}) =>
      vault.has(service) && {username: 'aster', password: vault.get(service)},
  );
  (Keychain.resetGenericPassword as jest.Mock).mockImplementation(
    async ({service}) => vault.delete(service),
  );
});

describe('sha256', () => {
  it.each([0, 1, 55, 56, 63, 64, 65, 119, 1000])(
    'matches the platform for %i bytes',
    length => {
      const data = randomBytes(length);
      expect(toHex(sha256(data))).toBe(
        createHash('sha256').update(data).digest('hex'),
      );
    },
  );
});

describe('verifyIdToken', () => {
  const expected = {
    issuer: 'https://auth.openai.com',
    audience: 'oaiapp_1',
    nonce: 'n',
  };
  const good = {
    iss: expected.issuer,
    aud: 'oaiapp_1',
    nonce: 'n',
    sub: 'u',
    exp: Date.now() / 1000 + 600,
  };

  it('accepts a signed token for this sign-in', () => {
    expect(verifyIdToken(idToken(good), [jwk], expected).sub).toBe('u');
  });

  it.each([
    ['another audience', {...good, aud: 'other'}],
    ['another nonce', {...good, nonce: 'x'}],
    ['another issuer', {...good, iss: 'https://evil.example'}],
    ['an expired token', {...good, exp: 1000}],
  ])('rejects %s', (_label, claims) => {
    expect(() => verifyIdToken(idToken(claims), [jwk], expected)).toThrow();
  });

  it('rejects changed contents and unsigned tokens', () => {
    const [header, , signature] = idToken(good).split('.');
    const forged = toBase64Url(JSON.stringify({...good, sub: 'someone'}));
    expect(() =>
      verifyIdToken(`${header}.${forged}.${signature}`, [jwk], expected),
    ).toThrow('signature');
    expect(() => verifyIdToken(idToken(good, 'none'), [jwk], expected)).toThrow(
      'algorithm',
    );
  });
});

/** Runs a sign-in, answering the browser step with `query`. */
async function runSignIn(
  answer: (authorize: URLSearchParams) => Record<string, string>,
) {
  let onSocket!: (socket: any) => void;
  const server: any = new EventEmitter();
  server.listen = jest.fn(() => {
    Promise.resolve().then(() => server.emit('listening'));
  });
  server.close = jest.fn();
  jest.spyOn(TcpSocket, 'createServer').mockImplementation(((
    _o: unknown,
    handler: any,
  ) => {
    onSocket = handler;
    return server;
  }) as any);
  const pages: string[] = [];
  const visit = (query: string) => {
    const socket: any = new EventEmitter();
    socket.write = (text: string, _e: string, done: () => void) => {
      pages.push(text);
      done();
    };
    socket.end = jest.fn();
    socket.destroy = jest.fn();
    onSocket(socket);
    socket.emit(
      'data',
      `GET /auth/callback?${query} HTTP/1.1\r\nHost: x\r\n\r\n`,
    );
  };
  jest.spyOn(Linking, 'openURL').mockImplementation(async url => {
    const authorize = new URLSearchParams(url.split('?')[1]);
    visit('state=wrong&code=stolen');
    visit(new URLSearchParams(answer(authorize)).toString());
  });
  const outcome = signInToChatGpt();
  await outcome.catch(() => {});
  return {outcome, server, pages};
}

describe('ChatGPT plan sign-in', () => {
  const approve = (authorize: URLSearchParams) => {
    fetchMock.mockImplementation(async (url: string, init: any) => {
      if (url.endsWith('jwks.json')) {
        return json({keys: [jwk]});
      }
      const sent = new URLSearchParams(init.body);
      expect(
        createHash('sha256')
          .update(sent.get('code_verifier')!)
          .digest('base64url'),
      ).toBe(authorize.get('code_challenge'));
      expect(sent.get('redirect_uri')).toBe(authorize.get('redirect_uri'));
      expect(sent.get('client_id')).toBe('oaiapp_1');
      return json({
        id_token: idToken({
          iss: 'https://auth.openai.com',
          aud: 'oaiapp_1',
          nonce: authorize.get('nonce'),
          sub: 'u',
          email: 'a@b.c',
          exp: Date.now() / 1000 + 600,
        }),
        access_token: 'access-1',
        refresh_token: 'refresh-1',
        expires_in: 30,
        scope: authorize.get('scope'),
      });
    });
    return {state: authorize.get('state')!, code: 'c', client_id: 'oaiapp_1'};
  };

  it('connects, renews once for many callers, and forgets on sign-out', async () => {
    const {outcome, server, pages} = await runSignIn(approve);
    await expect(outcome).resolves.toEqual({email: 'a@b.c'});
    expect(server.listen.mock.calls[0][0].host).toBe('127.0.0.1');
    expect(server.close).toHaveBeenCalled();
    expect(pages[0]).toContain('404');
    expect(pages[1]).toContain('You are connected');

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      json({
        access_token: 'access-2',
        refresh_token: 'refresh-2',
        expires_in: 3600,
      }),
    );
    expect(
      await Promise.all([chatGptAccessToken(), chatGptAccessToken()]),
    ).toEqual(['access-2', 'access-2']);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await signOutOfChatGpt();
    expect(await isChatGptConnected()).toBe(false);
    await expect(chatGptAccessToken()).rejects.toMatchObject({
      kind: 'signed_out',
    });
  });

  it('keeps nothing when the user declines', async () => {
    const {outcome} = await runSignIn(authorize => ({
      state: authorize.get('state')!,
      error: 'access_denied',
    }));
    await expect(outcome).rejects.toMatchObject({kind: 'cancelled'});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await isChatGptConnected()).toBe(false);
  });
});

describe('instApped account', () => {
  it('proves the request came from this phone', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await beginInstappedSignIn();
    const url = openUrl.mock.calls.at(-1)![0];
    const challenge = /challenge=([a-f0-9]{64})/.exec(url)![1];
    fetchMock.mockResolvedValue(
      json({name: 'Noel', apps: [{id: 1, name: 'A'}]}),
    );
    const account = await finishInstappedSignIn(` ${'g'.repeat(40)}\n`);
    const [, init] = fetchMock.mock.calls[0];
    const {verifier} = JSON.parse(init.body);
    expect(createHash('sha256').update(verifier).digest('hex')).toBe(challenge);
    expect(url).not.toContain(verifier);
    expect(init.headers.Authorization).toBe(`Bearer ${'g'.repeat(40)}`);
    expect(account).toEqual({name: 'Noel', apps: [{id: '1', name: 'A'}]});
  });

  it('refuses text that is not a code without sending it', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await beginInstappedSignIn();
    await expect(
      finishInstappedSignIn('my shopping list: eggs and milk please'),
    ).rejects.toMatchObject({kind: 'wrong_code'});
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('GitHub', () => {
  const repo = {fullName: 'me/app', defaultBranch: 'main'};

  it('opens a pull request and never writes to the default branch', async () => {
    vault.set('aster-connection-github', JSON.stringify('token'));
    fetchMock.mockImplementation(async (url: string, init: any) => {
      if (url.includes('/git/ref/')) {
        return json({object: {sha: 'head'}});
      }
      if (url.includes('/contents/') && init.method === 'GET') {
        return json({message: 'Not Found'}, 404);
      }
      return json({html_url: 'https://github.com/me/app/pull/1'});
    });
    await expect(
      proposeGitHubChange({
        repo,
        path: 'docs/é.md',
        content: 'héllo',
        title: 'T',
      }),
    ).resolves.toEqual({url: 'https://github.com/me/app/pull/1'});
    const writes = fetchMock.mock.calls
      .filter(([, init]) => init.method !== 'GET')
      .map(([url, init]) => ({url, body: JSON.parse(init.body)}));
    expect(writes).toHaveLength(3);
    expect(writes[0].body.ref).toMatch(/^refs\/heads\/aster\/\d{14}$/);
    expect(writes[1].body.branch).toBe(
      writes[0].body.ref.replace('refs/heads/', ''),
    );
    expect(Buffer.from(writes[1].body.content, 'base64').toString()).toBe(
      'héllo',
    );
    expect(writes[2].body.base).toBe('main');
  });

  it.each(['../x', 'a//b', '', '.git/config', 'a/./b'])(
    'refuses the path %p',
    path => expect(cleanRepoPath(path)).toBeUndefined(),
  );
});
