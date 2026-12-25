import {makeAutoObservable, runInAction} from 'mobx';

import {
  projectRepository,
  type ProjectData,
  type ProjectInput,
} from '../repositories/ProjectRepository';
import {notesFragment, type ProjectExcerpt} from '../utils/projectContext';

import {chatSessionStore} from './ChatSessionStore';

/** Local project folders. Everything stays in the on-device database. */
class ProjectStore {
  projects: ProjectData[] = [];

  constructor() {
    makeAutoObservable(this);
    this.load();
  }

  async load(): Promise<void> {
    try {
      const projects = await projectRepository.getAll();
      runInAction(() => {
        this.projects = projects;
      });
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  }

  find(id?: string): ProjectData | undefined {
    return id ? this.projects.find(project => project.id === id) : undefined;
  }

  /** The project the open chat, or the next new chat, belongs to. */
  get active(): ProjectData | undefined {
    return this.find(chatSessionStore.activeProjectId);
  }

  async save(input: ProjectInput, id?: string): Promise<ProjectData> {
    const saved = id
      ? await projectRepository.update(id, input)
      : await projectRepository.create(input);
    runInAction(() => {
      this.projects = id
        ? this.projects.map(item => (item.id === id ? saved : item))
        : [...this.projects, saved];
    });
    return saved;
  }

  async setOwner(id: string, ownerPalId: string): Promise<void> {
    const project = this.find(id);
    if (project) {
      await this.save({...project, ownerPalId}, id);
    }
  }

  async remove(id: string): Promise<void> {
    await projectRepository.remove(id);
    runInAction(() => {
      this.projects = this.projects.filter(project => project.id !== id);
    });
    chatSessionStore.forgetProject(id);
  }

  /** What the open project adds to the next request. */
  async contextFor(
    message: string,
  ): Promise<{notes?: string; excerpts: ProjectExcerpt[]}> {
    const project = this.active;
    if (!project) {
      return {excerpts: []};
    }
    let excerpts: ProjectExcerpt[] = [];
    if (project.recall) {
      try {
        excerpts = await projectRepository.findExcerpts(
          chatSessionStore.sessions
            .filter(
              session =>
                session.projectId === project.id &&
                session.id !== chatSessionStore.activeSessionId,
            )
            .map(({id, title}) => ({id, title})),
          message,
        );
      } catch (error) {
        console.warn('Project recall skipped:', error);
      }
    }
    return {notes: notesFragment(project.notes), excerpts};
  }

  searchChats(query: string): Promise<Set<string>> {
    return projectRepository.searchChats(query);
  }
}

export const projectStore = new ProjectStore();
