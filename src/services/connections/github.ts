import {Buffer} from 'buffer';

import {fetchWithTimeout} from '../../api/http';

import {clearSecret, readSecret, writeSecret} from './secrets';

const API = 'https://api.github.com';
const SECRET = 'github';

export const GITHUB_TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new';

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GitHubError';
  }
}

export interface GitHubRepo {
  fullName: string;
  defaultBranch: string;
}

async function call(
  path: string,
  options: {method?: string; body?: unknown; token?: string} = {},
): Promise<any> {
  const token = options.token ?? (await readSecret<string>(SECRET));
  if (!token) {
    throw new GitHubError(401, 'GitHub is not connected');
  }
  const response = await fetchWithTimeout(
    `${API}${path}`,
    {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Aster',
        ...(options.body ? {'Content-Type': 'application/json'} : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    },
    {timeoutMs: 30000},
  );
  const body = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new GitHubError(
      response.status,
      body?.message ?? `GitHub answered ${response.status}`,
    );
  }
  return body;
}

export async function connectGitHub(token: string): Promise<{login: string}> {
  const clean = token.trim();
  const user = await call('/user', {token: clean});
  await writeSecret(SECRET, clean);
  return {login: user.login};
}

export const disconnectGitHub = () => clearSecret(SECRET);

/** Repositories the token can write to, most recently pushed first. */
export async function listGitHubRepos(): Promise<GitHubRepo[]> {
  const repos = await call('/user/repos?sort=pushed&per_page=100');
  return repos
    .filter((repo: any) => repo.permissions?.push && !repo.archived)
    .map((repo: any) => ({
      fullName: repo.full_name,
      defaultBranch: repo.default_branch,
    }));
}

export interface GitHubChange {
  repo: GitHubRepo;
  path: string;
  content: string;
  title: string;
}

const encodePath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/');

/** A path inside the repository, or undefined when it could point elsewhere. */
export function cleanRepoPath(raw: string): string | undefined {
  const parts = raw.trim().replace(/^\/+/, '').split('/');
  return parts.some(
    part => !part || part === '.' || part === '..' || part === '.git',
  )
    ? undefined
    : parts.join('/');
}

/**
 * Puts one file on a new branch and opens a pull request for it. The default
 * branch is never written to: merging stays a decision made on GitHub.
 */
export async function proposeGitHubChange(
  {repo, path, content, title}: GitHubChange,
  now = new Date(),
): Promise<{url: string}> {
  const base = `/repos/${repo.fullName}`;
  const stamp = now.toISOString().replace(/\D/g, '').slice(0, 14);
  const branch = `aster/${stamp}`;
  const head = await call(
    `${base}/git/ref/heads/${encodePath(repo.defaultBranch)}`,
  );
  let existing: string | undefined;
  try {
    const file = await call(
      `${base}/contents/${encodePath(path)}?ref=${encodeURIComponent(repo.defaultBranch)}`,
    );
    if (Array.isArray(file)) {
      throw new GitHubError(422, `${path} is a folder`);
    }
    existing = file.sha;
  } catch (error) {
    if (!(error instanceof GitHubError) || error.status !== 404) {
      throw error;
    }
  }
  await call(`${base}/git/refs`, {
    method: 'POST',
    body: {ref: `refs/heads/${branch}`, sha: head.object.sha},
  });
  await call(`${base}/contents/${encodePath(path)}`, {
    method: 'PUT',
    body: {
      message: title,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
      ...(existing ? {sha: existing} : {}),
    },
  });
  const pull = await call(`${base}/pulls`, {
    method: 'POST',
    body: {
      title,
      head: branch,
      base: repo.defaultBranch,
      body: 'Sent from Aster.',
    },
  });
  return {url: pull.html_url};
}

/** Creates a customer-owned private repository; never enables Pages. */
export async function createPrivateStudioRepo(
  name: string,
): Promise<GitHubRepo> {
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(name) ||
    name.endsWith('.git')
  ) {
    throw new GitHubError(422, 'Invalid repository name');
  }
  const repo = await call('/user/repos', {
    method: 'POST',
    body: {name, private: true, auto_init: true},
  });
  if (!repo.private) {
    throw new GitHubError(403, 'Repository privacy could not be verified');
  }
  return {fullName: repo.full_name, defaultBranch: repo.default_branch};
}

/** Check live visibility before sending Studio source, then open a PR only. */
export async function proposePrivateStudioSite(repo: GitHubRepo, html: string) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo.fullName)) {
    throw new GitHubError(422, 'Invalid repository');
  }
  const current = await call('/repos/' + repo.fullName);
  if (!current.private || !current.permissions?.push || current.archived) {
    throw new GitHubError(403, 'A writable private repository is required');
  }
  return proposeGitHubChange({
    repo: {fullName: current.full_name, defaultBranch: current.default_branch},
    path: 'index.html',
    content: html,
    title: 'Aster Studio website draft',
  });
}

export type ForgeRepoFile = {path: string; sha: string; size: number};
export async function listForgeKnowledgeFiles(
  repository: string,
): Promise<ForgeRepoFile[]> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository))
    throw new GitHubError(422, 'Enter owner/repository.');
  const repo = await call('/repos/' + repository);
  const commit = await call(
    '/repos/' +
      repository +
      '/commits/' +
      encodeURIComponent(repo.default_branch),
  );
  const tree = await call(
    '/repos/' +
      repository +
      '/git/trees/' +
      commit.commit.tree.sha +
      '?recursive=1',
  );
  if (tree.truncated)
    throw new GitHubError(422, 'Repository is too large to safely list.');
  return tree.tree
    .filter(
      (f: any) =>
        f.type === 'blob' &&
        typeof f.size === 'number' &&
        f.size > 0 &&
        f.size <= 50000 &&
        typeof f.path === 'string' &&
        cleanRepoPath(f.path) === f.path &&
        !f.path.split('/').some((p: string) => p.startsWith('.')) &&
        /\.(md|txt|csv)$/i.test(f.path),
    )
    .slice(0, 100)
    .map((f: any) => ({path: f.path, sha: f.sha, size: f.size}));
}

export async function readForgeKnowledgeFile(
  repository: string,
  file: ForgeRepoFile,
) {
  if (
    !/^[\w.-]+\/[\w.-]+$/.test(repository) ||
    !/^[a-f0-9]{40}$/i.test(file.sha)
  )
    throw new GitHubError(422, 'Invalid source.');
  const blob = await call('/repos/' + repository + '/git/blobs/' + file.sha);
  if (
    blob.sha !== file.sha ||
    blob.encoding !== 'base64' ||
    blob.size > 50000 ||
    typeof blob.content !== 'string'
  )
    throw new GitHubError(422, 'Unsupported source.');
  const bytes = Buffer.from(blob.content, 'base64');
  if (bytes.length !== blob.size || bytes.length > 50000)
    throw new GitHubError(422, 'Invalid source size.');
  const text = bytes.toString('utf8');
  if (text.includes('\u0000') || text.includes('\ufffd'))
    throw new GitHubError(422, 'Source must be UTF-8 text.');
  return {
    title: repository + '/' + file.path + '@' + file.sha.slice(0, 8),
    text,
  };
}
