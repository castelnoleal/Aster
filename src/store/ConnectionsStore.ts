import AsyncStorage from '@react-native-async-storage/async-storage';
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';

import {CHATGPT_PLAN_URL} from '../api/chatgptPlan';
import {CLAUDE_URL} from '../api/claude';
import {profileFor} from '../api/servers';
import {
  signInToChatGpt,
  signOutOfChatGpt,
} from '../services/connections/chatgpt';
import {
  connectGitHub,
  disconnectGitHub,
  listGitHubRepos,
  type GitHubRepo,
} from '../services/connections/github';
import {
  beginInstappedSignIn,
  finishInstappedSignIn,
  InstappedError,
  refreshInstappedAccount,
  signOutOfInstapped,
  type InstappedAccount,
} from '../services/connections/instapped';
import type {ServerType} from '../utils/serverTypes';
import type {ServerConfig} from '../utils/types';

import {projectStore} from './ProjectStore';
import {serverStore} from './ServerStore';

export type KeyProvider = 'Anthropic' | 'OpenAI';

const KEY_PROVIDERS: Record<KeyProvider, {name: string; url: string}> = {
  Anthropic: {name: 'Claude', url: CLAUDE_URL},
  OpenAI: {name: 'OpenAI', url: 'https://api.openai.com'},
};

/**
 * Who Aster is connected to. Only names and choices are stored here; tokens
 * and keys stay in the device's secure storage.
 */
class ConnectionsStore {
  account: InstappedAccount | undefined = undefined;
  accountExpired = false;
  /** First characters of the request, to match against instApped's page. */
  accountRequest: string | undefined = undefined;
  chatGptEmail: string | undefined = undefined;
  chatGptWelcomed = false;
  gitHubLogin: string | undefined = undefined;
  gitHubRepo: GitHubRepo | undefined = undefined;
  gitHubRepos: GitHubRepo[] = [];

  constructor() {
    makeAutoObservable(this);
    makePersistable(this, {
      name: 'ConnectionsStore',
      properties: [
        'account',
        'accountExpired',
        'chatGptEmail',
        'chatGptWelcomed',
        'gitHubLogin',
        'gitHubRepo',
      ],
      storage: AsyncStorage,
    });
  }

  serverOf(type: ServerType): ServerConfig | undefined {
    return serverStore.servers.find(server => server.serverType === type);
  }

  modelsOf(server: ServerConfig) {
    const models = serverStore.serverModels.get(server.id) ?? [];
    const {isChatModel} = profileFor(server.serverType);
    return isChatModel ? models.filter(m => isChatModel(m.id)) : models;
  }

  isModelOn(serverId: string, modelId: string): boolean {
    return serverStore.userSelectedModels.some(
      m => m.serverId === serverId && m.remoteModelId === modelId,
    );
  }

  toggleModel(serverId: string, modelId: string) {
    if (this.isModelOn(serverId, modelId)) {
      serverStore.removeUserSelectedModel(serverId, modelId);
    } else {
      serverStore.addUserSelectedModel(serverId, modelId);
    }
  }

  /** Loads the model list; on failure the new server is taken back out. */
  private async openServer(
    name: string,
    url: string,
    serverType: ServerType,
    apiKey?: string,
  ): Promise<void> {
    const existing = this.serverOf(serverType);
    const previousKey = existing && (await serverStore.getApiKey(existing.id));
    const id = existing?.id ?? serverStore.addServer({name, url, serverType});
    if (apiKey) {
      await serverStore.setApiKey(id, apiKey);
    }
    const result = await serverStore.fetchModelsForServer(id);
    if (!result.ok) {
      if (!existing) {
        serverStore.removeServer(id);
      } else if (previousKey) {
        await serverStore.setApiKey(id, previousKey);
      }
      throw new Error(result.error);
    }
    const server = serverStore.servers.find(s => s.id === id);
    const models = server ? this.modelsOf(server) : [];
    if (models.length && !models.some(m => this.isModelOn(id, m.id))) {
      serverStore.addUserSelectedModel(id, models[0].id);
    }
  }

  async connectKey(provider: KeyProvider, key: string): Promise<void> {
    const {name, url} = KEY_PROVIDERS[provider];
    await this.openServer(name, url, provider, key.trim());
  }

  removeServer(type: ServerType) {
    const server = this.serverOf(type);
    if (server) {
      serverStore.removeServer(server.id);
    }
  }

  async connectChatGpt(): Promise<void> {
    const {email} = await signInToChatGpt();
    runInAction(() => {
      this.chatGptEmail = email;
    });
    await this.openServer('ChatGPT', CHATGPT_PLAN_URL, 'ChatGPT');
  }

  markChatGptWelcomed() {
    this.chatGptWelcomed = true;
  }

  async disconnectChatGpt(): Promise<void> {
    this.removeServer('ChatGPT');
    this.chatGptEmail = undefined;
    await signOutOfChatGpt();
  }

  async beginAccount(): Promise<void> {
    const request = await beginInstappedSignIn();
    runInAction(() => {
      this.accountRequest = request;
    });
  }

  async finishAccount(code: string): Promise<void> {
    const account = await finishInstappedSignIn(code);
    runInAction(() => {
      this.account = account;
      this.accountExpired = false;
      this.accountRequest = undefined;
    });
  }

  /** instApped grants last seven days. Offline keeps what was last known. */
  async refreshAccount(): Promise<void> {
    if (!this.account) {
      return;
    }
    try {
      const account = await refreshInstappedAccount();
      runInAction(() => {
        this.accountExpired = !account;
        this.account = account ?? this.account;
      });
    } catch (error) {
      if (error instanceof InstappedError && error.kind !== 'failed') {
        runInAction(() => {
          this.accountExpired = true;
        });
      }
    }
  }

  async signOutAccount(): Promise<void> {
    this.account = undefined;
    this.accountExpired = false;
    this.accountRequest = undefined;
    await signOutOfInstapped();
  }

  /** The Aster project for one of the user's instApped apps. */
  async projectForApp(app: {name: string}, notes: string): Promise<string> {
    const existing = projectStore.projects.find(p => p.name === app.name);
    const project =
      existing ??
      (await projectStore.save({name: app.name, notes, recall: true}));
    return project.id;
  }

  async connectGitHub(token: string): Promise<void> {
    const {login} = await connectGitHub(token);
    runInAction(() => {
      this.gitHubLogin = login;
    });
    await this.loadGitHubRepos();
  }

  async loadGitHubRepos(): Promise<void> {
    const repos = await listGitHubRepos();
    runInAction(() => {
      this.gitHubRepos = repos;
      const chosen = repos.find(r => r.fullName === this.gitHubRepo?.fullName);
      this.gitHubRepo = chosen ?? (repos.length === 1 ? repos[0] : undefined);
    });
  }

  chooseGitHubRepo(repo: GitHubRepo) {
    this.gitHubRepo = repo;
  }

  async disconnectGitHub(): Promise<void> {
    this.gitHubLogin = undefined;
    this.gitHubRepo = undefined;
    this.gitHubRepos = [];
    await disconnectGitHub();
  }
}

export const connectionsStore = new ConnectionsStore();
