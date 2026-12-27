import TcpSocket from 'react-native-tcp-socket';

const HOST = '127.0.0.1';
const PATH = '/auth/callback';
const MAX_REQUEST_BYTES = 16 * 1024;

const page = (title: string, text: string) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="margin:18vh auto;max-width:26em;padding:0 24px;font:17px/1.6 Georgia,serif;background:#181516;color:#fff1f1;text-align:center"><h1 style="color:#efa9ad;font-weight:500">${title}</h1><p>${text}</p>`;

const respond = (status: string, html: string) =>
  `HTTP/1.1 ${status}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n${html}`;

export interface LoopbackCallback {
  redirectUri: string;
  /** Resolves with the query of the first callback carrying our `state`. */
  result: Promise<URLSearchParams>;
  close(): void;
}

/** A one-shot listener on this phone only, for a browser to report back to. */
export async function openLoopbackCallback(
  state: string,
  timeoutMs = 10 * 60 * 1000,
): Promise<LoopbackCallback> {
  let settle!: (params: URLSearchParams) => void;
  let fail!: (error: Error) => void;
  const result = new Promise<URLSearchParams>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  result.catch(() => {});

  const server = TcpSocket.createServer({}, socket => {
    let received = '';
    socket.on('error', () => socket.destroy());
    socket.on('data', data => {
      received += data.toString();
      if (received.length > MAX_REQUEST_BYTES) {
        socket.destroy();
        return;
      }
      if (!received.includes('\r\n\r\n')) {
        return;
      }
      const target = /^GET (\S+) HTTP\/1\.[01]\r\n/.exec(received)?.[1] ?? '';
      const [path, query = ''] = target.split('?');
      const params = new URLSearchParams(query);
      const ours = path === PATH && params.get('state') === state;
      const html = !ours
        ? page('Not found', 'Start again from Aster.')
        : params.get('error')
          ? page(
              'Not connected',
              'Nothing was shared. You can return to Aster.',
            )
          : page('You are connected', 'Close this page and return to Aster.');
      socket.write(
        respond(ours ? '200 OK' : '404 Not Found', html),
        'utf8',
        () => socket.end(),
      );
      if (ours) {
        settle(params);
      }
    });
  });

  const port = await new Promise<number>((resolve, reject) => {
    const attempt = 20000 + Math.floor(Math.random() * 30000);
    server.on('listening', () => resolve(attempt));
    server.on('error', (error: Error) => reject(error));
    server.listen({port: attempt, host: HOST});
  });
  const timer = setTimeout(
    () => fail(new Error('Sign-in took too long')),
    timeoutMs,
  );
  return {
    redirectUri: `http://${HOST}:${port}${PATH}`,
    result,
    close: () => {
      clearTimeout(timer);
      fail(new Error('Sign-in cancelled'));
      server.close();
    },
  };
}
