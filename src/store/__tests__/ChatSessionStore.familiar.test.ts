import {chatSessionStore} from '../ChatSessionStore';
import {palStore} from '../PalStore';
import {uiStore} from '../UIStore';

const pal = (id: string, name: string) => ({id, name, source: 'local'}) as any;

describe('ChatSessionStore: who leads a new chat', () => {
  beforeEach(() => {
    chatSessionStore.sessions = [];
    chatSessionStore.activeSessionId = null;
    chatSessionStore.newChatPalId = undefined;
    uiStore.lastFamiliarId = undefined;
    palStore.pals = [pal('v', 'Vesper'), pal('c', 'Cinder')];
  });

  it('starts with Vesper before any choice', () => {
    chatSessionStore.beginWithFamiliar();
    expect(chatSessionStore.newChatPalId).toBe('v');
  });

  it('returns to the familiar the user chose last', async () => {
    await chatSessionStore.setActivePal('c');
    chatSessionStore.newChatPalId = undefined;
    chatSessionStore.beginWithFamiliar();
    expect(chatSessionStore.newChatPalId).toBe('c');
  });

  it('respects choosing none', async () => {
    await chatSessionStore.setActivePal(undefined);
    chatSessionStore.beginWithFamiliar();
    expect(chatSessionStore.newChatPalId).toBeUndefined();
  });

  it('leaves an open chat alone', () => {
    chatSessionStore.activeSessionId = 'open';
    chatSessionStore.beginWithFamiliar();
    expect(chatSessionStore.newChatPalId).toBeUndefined();
  });

  it('starts plainly when Vesper was deleted', () => {
    palStore.pals = [];
    chatSessionStore.beginWithFamiliar();
    expect(chatSessionStore.newChatPalId).toBeUndefined();
  });
});
