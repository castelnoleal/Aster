import {fetchWithTimeout} from '../../api/http';
import {
  readSecret,
  writeSecret,
  clearSecret,
} from '../../services/connections/secrets';
import {trainingJob, type Profile} from './core';

const SECRET = 'forge-worker';
type Connection = {url: string; token: string};

export async function connectWorker(url: string, token: string) {
  const target = new URL(url.trim());
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    target.search ||
    target.hash ||
    target.pathname !== '/'
  ) {
    throw new Error('Use the root HTTPS URL of a trusted Forge worker.');
  }
  if (token.trim().length < 32) {
    throw new Error('Worker token must contain at least 32 characters.');
  }
  const connection = {url: target.origin, token: token.trim()};
  await request(connection, '/health');
  await writeSecret(SECRET, connection);
}
export const disconnectWorker = () => clearSecret(SECRET);
export async function workerAddress() {
  return (await readSecret<Connection>(SECRET))?.url;
}
async function request(connection: Connection, path: string, body?: unknown) {
  const response = await fetchWithTimeout(
    connection.url + path,
    {
      method: body === undefined ? 'GET' : 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + connection.token,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    {timeoutMs: 30000},
  );
  if (!response.ok) {
    throw new Error('Forge worker returned HTTP ' + response.status);
  }
  return response.json();
}
async function activeConnection() {
  const connection = await readSecret<Connection>(SECRET);
  if (!connection) {
    throw new Error('Connect your Forge worker first.');
  }
  return connection;
}
export async function submitWorkerJob(profile: Profile): Promise<string> {
  const result = await request(
    await activeConnection(),
    '/jobs',
    trainingJob(profile),
  );
  if (!/^[a-f0-9]{32}$/.test(result.id)) {
    throw new Error('Invalid job receipt.');
  }
  return result.id;
}
export async function workerJobStatus(id: string): Promise<string> {
  if (!/^[a-f0-9]{32}$/.test(id)) {
    throw new Error('Invalid job ID.');
  }
  const result = await request(await activeConnection(), '/jobs/' + id);
  return String(result.status);
}
