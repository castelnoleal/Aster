export const mockConnectionsStore = {
  account: undefined as
    | {name: string; apps: {id: string; name: string}[]}
    | undefined,
  accountExpired: false,
  accountRequest: undefined as string | undefined,
  chatGptEmail: undefined as string | undefined,
  chatGptWelcomed: false,
  gitHubLogin: undefined as string | undefined,
  gitHubRepo: undefined as
    | {fullName: string; defaultBranch: string}
    | undefined,
  gitHubRepos: [] as {fullName: string; defaultBranch: string}[],
  serverOf: jest.fn(),
  modelsOf: jest.fn(() => []),
  isModelOn: jest.fn(() => false),
  toggleModel: jest.fn(),
  connectKey: jest.fn(() => Promise.resolve()),
  removeServer: jest.fn(),
  connectChatGpt: jest.fn(() => Promise.resolve()),
  markChatGptWelcomed: jest.fn(),
  disconnectChatGpt: jest.fn(() => Promise.resolve()),
  beginAccount: jest.fn(() => Promise.resolve()),
  finishAccount: jest.fn(() => Promise.resolve()),
  refreshAccount: jest.fn(() => Promise.resolve()),
  signOutAccount: jest.fn(() => Promise.resolve()),
  projectForApp: jest.fn(() => Promise.resolve('project-1')),
  connectGitHub: jest.fn(() => Promise.resolve()),
  loadGitHubRepos: jest.fn(() => Promise.resolve()),
  chooseGitHubRepo: jest.fn(),
  disconnectGitHub: jest.fn(() => Promise.resolve()),
};
