jest.unmock('../../store');
jest.mock('../../repositories/ProjectRepository', () => ({
  projectRepository: {
    getAll: jest.fn().mockResolvedValue([]),
    create: jest.fn(async (input: any) => ({id: 'p1', ...input})),
    update: jest.fn(async (id: string, input: any) => ({...input, id})),
    remove: jest.fn().mockResolvedValue(undefined),
    findExcerpts: jest.fn().mockResolvedValue([{title: 'T', text: 'x'}]),
    searchChats: jest.fn(),
  },
}));

import {projectRepository} from '../../repositories/ProjectRepository';
import {chatSessionRepository} from '../../repositories/ChatSessionRepository';
import {chatSessionStore, projectStore} from '..';

const repository = projectRepository as jest.Mocked<typeof projectRepository>;
const session = (id: string, projectId?: string) =>
  ({id, title: id, date: '', messages: [], projectId}) as any;

describe('ProjectStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    projectStore.projects = [
      {id: 'p1', name: 'Site', notes: 'Use blue', recall: false},
    ];
    chatSessionStore.sessions = [
      session('a', 'p1'),
      session('b', 'p1'),
      session('c'),
    ];
    chatSessionStore.activeSessionId = 'a';
  });

  it('adds only pinned notes unless excerpts are switched on', async () => {
    const context = await projectStore.contextFor('budget');
    expect(context.notes).toContain('Use blue');
    expect(context.excerpts).toEqual([]);
    expect(repository.findExcerpts).not.toHaveBeenCalled();
  });

  it('looks only in this project and never in the open chat', async () => {
    projectStore.projects[0].recall = true;
    await projectStore.contextFor('budget');
    expect(repository.findExcerpts).toHaveBeenCalledWith(
      [{id: 'b', title: 'b'}],
      'budget',
    );
  });

  it('adds nothing to a chat outside any project', async () => {
    chatSessionStore.activeSessionId = 'c';
    await expect(projectStore.contextFor('budget')).resolves.toEqual({
      excerpts: [],
    });
  });

  it('still sends when recall fails', async () => {
    projectStore.projects[0].recall = true;
    repository.findExcerpts.mockRejectedValueOnce(new Error('locked'));
    jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
    const context = await projectStore.contextFor('budget');
    expect(context.excerpts).toEqual([]);
  });

  it('keeps the chats of a deleted project', async () => {
    await projectStore.remove('p1');
    expect(projectStore.projects).toEqual([]);
    expect(chatSessionStore.sessions).toHaveLength(3);
    expect(chatSessionStore.sessions.every(s => !s.projectId)).toBe(true);
  });

  it('files a new chat in the chosen project under its lead', () => {
    chatSessionStore.startProjectChat('p1', 'lead');
    expect(chatSessionStore.activeProjectId).toBe('p1');
    expect(chatSessionStore.activePalId).toBe('lead');
  });

  it('moves a chat between projects', async () => {
    (chatSessionRepository as any).setSessionPlacement = jest.fn();
    await chatSessionStore.setSessionProject('c', 'p1');
    expect(chatSessionStore.sessions[2].projectId).toBe('p1');
    await chatSessionStore.setSessionProject('c', undefined);
    expect(
      (chatSessionRepository as any).setSessionPlacement,
    ).toHaveBeenLastCalledWith('c', {projectId: null});
  });
});
