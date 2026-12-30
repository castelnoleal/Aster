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
    .filter(
      (repo: any) =>
        (repo.permissions?.pull || repo.permissions?.push) && !repo.archived,
    )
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

/** Scoped repository access for a user-selected repository. Never takes a URL. */
export async function inspectGitHub(
  repo: GitHubRepo,
  action: string,
  path = '',
  query = '',
  offset = 0,
): Promise<string> {
  const base = `/repos/${repo.fullName}`;
  const ref = encodeURIComponent(repo.defaultBranch);
  if (action === 'tree') {
    const data = await call(`${base}/git/trees/${ref}?recursive=1`);
    const entries = (data.tree ?? [])
      .filter((x: any) => x.type === 'blob')
      .map((x: any) => x.path);
    return JSON.stringify({
      branch: repo.defaultBranch,
      total: entries.length,
      truncated: !!data.truncated,
      offset,
      files: entries.slice(offset, offset + 80),
    });
  }
  if (action === 'read') {
    const safe = cleanRepoPath(path);
    if (!safe) throw new Error('Choose a valid file path.');
    const head = await getGitHubHead(repo);
    const data = await call(`${base}/contents/${encodePath(safe)}?ref=${head}`);
    if (Array.isArray(data) || data.encoding !== 'base64' || data.size > 250000)
      throw new Error('Choose a smaller text file.');
    const content = Buffer.from(data.content, 'base64').toString('utf8');
    if (content.includes('\u0000')) throw new Error('Binary file.');
    return JSON.stringify({
      path: safe,
      head,
      sha: data.sha,
      offset,
      total: content.length,
      text: content.slice(offset, offset + 7000),
    });
  }
  if (action === 'search') {
    if (!query.trim() || query.length > 120 || /[\r\n:]/.test(query))
      throw new Error('Use a short plain-text search, without qualifiers.');
    const data = await call(
      `/search/code?q=${encodeURIComponent(query + ' repo:' + repo.fullName)}&per_page=20`,
    );
    return JSON.stringify({
      total: data.total_count,
      matches: (data.items ?? [])
        .filter(
          (x: any) =>
            x.repository?.full_name?.toLowerCase() ===
            repo.fullName.toLowerCase(),
        )
        .map((x: any) => ({path: x.path, url: x.html_url})),
    });
  }
  if (action === 'commits') {
    const data = await call(`${base}/commits?sha=${ref}&per_page=10`);
    return JSON.stringify(
      data.map((x: any) => ({
        sha: x.sha,
        message: x.commit?.message,
        url: x.html_url,
      })),
    );
  }
  if (action === 'issues') {
    const data = await call(`${base}/issues?state=open&per_page=15`);
    return JSON.stringify(
      data.map((x: any) => ({
        number: x.number,
        title: x.title,
        url: x.html_url,
      })),
    );
  }
  if (action === 'workflows') {
    const data = await call(`${base}/actions/runs?branch=${ref}&per_page=10`);
    return JSON.stringify(
      (data.workflow_runs ?? []).map((x: any) => ({
        id: x.id,
        name: x.name,
        status: x.status,
        conclusion: x.conclusion,
        url: x.html_url,
      })),
    );
  }
  if (action === 'jobs') {
    if (!/^\d+$/.test(path)) throw new Error('Use a workflow run ID.');
    const data = await call(`${base}/actions/runs/${path}/jobs?per_page=30`);
    return JSON.stringify(
      (data.jobs ?? []).map((x: any) => ({
        name: x.name,
        conclusion: x.conclusion,
        url: x.html_url,
        steps: x.steps?.map((s: any) => ({
          name: s.name,
          conclusion: s.conclusion,
        })),
      })),
    );
  }
  throw new Error('Unknown repository action.');
}

export interface RepositoryEdit {
  path: string;
  oldText: string;
  newText: string;
}

/** Exact-match edits, a single commit and a separate branch; never merge. */
export async function proposeRepositoryEdits(
  repo: GitHubRepo,
  title: string,
  edits: RepositoryEdit[],
  expectedHead: string,
  signal?: AbortSignal,
): Promise<string> {
  const base = `/repos/${repo.fullName}`;
  const ref = encodePath(repo.defaultBranch);
  const head = await call(`${base}/git/ref/heads/${ref}`);
  if (head.object.sha !== expectedHead)
    throw new Error('Branch changed. Read the files again.');
  const commit = await call(`${base}/git/commits/${expectedHead}`);
  const tree: any[] = [];
  const paths = new Set<string>();
  for (const edit of edits) {
    const path = cleanRepoPath(edit.path);
    if (
      !path ||
      paths.has(path) ||
      !edit.oldText ||
      path.startsWith('.github/workflows/')
    )
      throw new Error('Invalid, duplicate or protected edit path.');
    paths.add(path);
    const entry = await call(
      `${base}/contents/${encodePath(path)}?ref=${expectedHead}`,
    );
    if (
      Array.isArray(entry) ||
      entry.type !== 'file' ||
      entry.encoding !== 'base64' ||
      entry.size > 250000
    )
      throw new Error('Only small text files are supported.');
    const original = Buffer.from(entry.content, 'base64').toString('utf8');
    if (
      original.includes('\u0000') ||
      original.split(edit.oldText).length !== 2
    )
      throw new Error('Expected text must match exactly once: ' + path);
    const content = original.replace(edit.oldText, () => edit.newText);
    const item = await call(`${base}/git/trees/${commit.tree.sha}?recursive=1`);
    const mode = item.tree?.find((x: any) => x.path === path)?.mode;
    if (mode !== '100644' && mode !== '100755')
      throw new Error('Unsupported file mode.');
    tree.push({path, mode, type: 'blob', content});
  }
  if (signal?.aborted) throw new Error('Cancelled.');
  const next = await call(`${base}/git/trees`, {
    method: 'POST',
    body: {base_tree: commit.tree.sha, tree},
  });
  const revision = await call(`${base}/git/commits`, {
    method: 'POST',
    body: {message: title, tree: next.sha, parents: [expectedHead]},
  });
  if (signal?.aborted) throw new Error('Cancelled before opening branch.');
  const branch =
    'aster/agent-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  await call(`${base}/git/refs`, {
    method: 'POST',
    body: {ref: 'refs/heads/' + branch, sha: revision.sha},
  });
  const pr = await call(`${base}/pulls`, {
    method: 'POST',
    body: {
      title,
      head: branch,
      base: repo.defaultBranch,
      body: 'Proposed from Aster with user confirmation.',
      draft: true,
    },
  });
  return pr.html_url;
}
export async function getGitHubHead(repo: GitHubRepo): Promise<string> {
  const head = await call(
    `/repos/${repo.fullName}/git/ref/heads/${encodePath(repo.defaultBranch)}`,
  );
  return head.object.sha;
}
