import {Q} from '@nozbe/watermelondb';

import {database, Message} from '../database';
import type Project from '../database/models/Project';
import {derivedText} from '../utils/chat';
import {
  rankExcerpts,
  searchTerms,
  type ProjectExcerpt,
} from '../utils/projectContext';

export interface ProjectData {
  id: string;
  name: string;
  ownerPalId?: string;
  notes: string;
  recall: boolean;
}
export type ProjectInput = Omit<ProjectData, 'id'>;

// Recall reads recent history only, so a long project cannot slow a send.
const RECALL_MESSAGE_LIMIT = 300;
const SEARCH_MESSAGE_LIMIT = 500;

const toData = (record: Project): ProjectData => ({
  id: record.id,
  name: record.name,
  ownerPalId: record.ownerPalId || undefined,
  notes: record.notes || '',
  recall: !!record.recall,
});

class ProjectRepository {
  private get projects() {
    return database.collections.get<Project>('projects');
  }

  async getAll(): Promise<ProjectData[]> {
    const records = await this.projects
      .query(Q.sortBy('created_at', Q.asc))
      .fetch();
    return records.map(toData);
  }

  async create(input: ProjectInput): Promise<ProjectData> {
    const record = await database.write(() =>
      this.projects.create(project => {
        Object.assign(project, input);
      }),
    );
    return toData(record);
  }

  async update(
    id: string,
    changes: Partial<ProjectInput>,
  ): Promise<ProjectData> {
    const record = await this.projects.find(id);
    await database.write(() =>
      record.update(project => {
        Object.assign(project, changes);
      }),
    );
    return toData(record);
  }

  /** Removes the folder. Its chats stay and become unfiled. */
  async remove(id: string): Promise<void> {
    const record = await this.projects.find(id);
    const chats = await database.collections
      .get('chat_sessions')
      .query(Q.where('project_id', id))
      .fetch();
    await database.write(async () => {
      for (const chat of chats) {
        await chat.update((session: any) => {
          session.projectId = null;
        });
      }
      await record.destroyPermanently();
    });
  }

  /** Relevant snippets from this project's other chats. */
  async findExcerpts(
    chats: ReadonlyArray<{id: string; title: string}>,
    message: string,
  ): Promise<ProjectExcerpt[]> {
    const terms = searchTerms(message);
    if (!terms.length || !chats.length) {
      return [];
    }
    const messages = await database.collections
      .get<Message>('messages')
      .query(
        Q.where('session_id', Q.oneOf(chats.map(chat => chat.id))),
        Q.sortBy('created_at', Q.desc),
        Q.take(RECALL_MESSAGE_LIMIT),
      )
      .fetch();
    const titles = new Map(chats.map(chat => [chat.id, chat.title]));
    return rankExcerpts(
      messages.map(record => ({
        chatId: record.sessionId,
        title: titles.get(record.sessionId) ?? '',
        text: derivedText(record.toMessageObject()),
        time: record.createdAt,
      })),
      terms,
    );
  }

  /** Ids of chats with a message containing `query`. */
  async searchChats(query: string): Promise<Set<string>> {
    const like = `%${Q.sanitizeLikeString(query)}%`;
    const needle = query.toLocaleLowerCase();
    const messages = await database.collections
      .get<Message>('messages')
      .query(
        Q.or(Q.where('text', Q.like(like)), Q.where('metadata', Q.like(like))),
        Q.sortBy('created_at', Q.desc),
        Q.take(SEARCH_MESSAGE_LIMIT),
      )
      .fetch();
    // Metadata also holds ids and timings; confirm against the visible text.
    return new Set(
      messages
        .filter(record =>
          derivedText(record.toMessageObject())
            .toLocaleLowerCase()
            .includes(needle),
        )
        .map(record => record.sessionId),
    );
  }
}

export const projectRepository = new ProjectRepository();
