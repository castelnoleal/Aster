import {AppRegistry, AppState, DeviceEventEmitter} from 'react-native';
import {makeAutoObservable, reaction, runInAction, when} from 'mobx';

import {l10n} from '../../locales';
import {t} from '../../locales';
import NativeNotices from '../../specs/NativeNotices';
import {chatSessionStore, modelStore, palStore, uiStore} from '../../store';
import {requestNotices} from '../../utils/androidPermission';

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'latest'
  | 'noStore'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'failed';

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const SETTLE_MS = 1800;

/** New versions from Google Play, and what Aster says while it is closed. */
class Notices {
  state: UpdateState = 'idle';
  percent = 0;
  allowed = true;
  writing = false;
  private lastCheck = 0;
  private started = false;

  constructor() {
    makeAutoObservable<this, 'lastCheck' | 'started'>(this, {
      lastCheck: false,
      started: false,
    });
  }

  private get copy() {
    return l10n[uiStore.language].settingsPage.notices;
  }

  /** Runs once, when the app is first drawn. */
  start() {
    if (this.started || !NativeNotices) {
      return;
    }
    this.started = true;
    // Android pauses timers off the screen unless such a task is running, and
    // a reply waits on them. The phone starts it when someone leaves mid-reply.
    AppRegistry.registerHeadlessTask(
      'AsterWriting',
      () => () => when(() => !this.writing),
    );
    DeviceEventEmitter.addListener(
      'AsterUpdate',
      ({status, percent}: {status: string; percent: number}) =>
        runInAction(() => {
          this.percent = percent;
          this.state =
            status === 'ready'
              ? 'ready'
              : status === 'downloading'
                ? 'downloading'
                : 'available';
        }),
    );
    AppState.addEventListener('change', state => {
      if (state === 'active') {
        this.refreshAllowed();
        if (Date.now() - this.lastCheck > CHECK_EVERY_MS) {
          this.check();
        }
      }
    });
    reaction(
      () => [
        uiStore.noticeUpdates,
        uiStore.noticeEvening,
        uiStore.language,
        uiStore.lastFamiliarId,
      ],
      () => this.configure(),
      {fireImmediately: true},
    );
    this.refreshAllowed();
    when(
      () => uiStore.hasCompletedOnboarding && !uiStore.isStoryVisible,
      () => {
        setTimeout(() => this.welcome(), SETTLE_MS);
      },
    );
  }

  private async welcome() {
    if (!uiStore.noticesAsked) {
      runInAction(() => {
        uiStore.noticesAsked = true;
      });
      await this.ask();
    }
    await this.check();
  }

  private configure() {
    const familiar =
      palStore.pals.find(pal => pal.id === uiStore.lastFamiliarId)?.name ??
      'Vesper';
    NativeNotices?.configure({
      updates: uiStore.noticeUpdates,
      evening: uiStore.noticeEvening,
      updateTitle: this.copy.updateTitle,
      updateBody: this.copy.updateBody,
      eveningTitle: familiar,
      eveningLines: this.copy.eveningLines,
    });
  }

  /** The phone's own question. The model stays loaded while it is open. */
  async ask() {
    modelStore.disableAutoRelease('notices');
    try {
      await requestNotices();
    } finally {
      modelStore.enableAutoRelease('notices');
    }
    await this.refreshAllowed();
    return this.allowed;
  }

  async refreshAllowed() {
    const allowed =
      (await NativeNotices?.isAllowed().catch(() => true)) ?? true;
    runInAction(() => {
      this.allowed = allowed;
    });
  }

  openPhoneSettings() {
    NativeNotices?.openSettings();
  }

  /** A new version opens Google Play's update window once by itself. */
  async check(asked = false) {
    if (!NativeNotices || this.state === 'downloading') {
      return;
    }
    this.lastCheck = Date.now();
    if (asked) {
      this.state = 'checking';
    }
    try {
      const {status, version} = await NativeNotices.checkUpdate();
      runInAction(() => {
        this.state = status as UpdateState;
      });
      if (status === 'available' && uiStore.offeredVersion !== version) {
        runInAction(() => {
          uiStore.offeredVersion = version;
        });
        await this.update();
      }
    } catch (error) {
      console.warn('Update check failed:', error);
      runInAction(() => {
        this.state = asked ? 'failed' : 'idle';
      });
    }
  }

  async update() {
    try {
      await NativeNotices?.startUpdate();
    } catch (error) {
      console.warn('The update did not start:', error);
      runInAction(() => {
        this.state = 'failed';
      });
    }
  }

  finish() {
    NativeNotices?.finishUpdate();
  }

  /**
   * A reply has begun. Should the person leave Aster now, the model stays
   * loaded and the familiar goes on writing for as long as Android allows.
   */
  replyStarted() {
    if (!NativeNotices || !uiStore.noticeReplies) {
      return;
    }
    this.writing = true;
    modelStore.disableAutoRelease('reply');
    NativeNotices.setWriting(t(this.copy.writing, {name: this.familiar}));
  }

  /** A reply has ended, and the model is free again. */
  async replyFinished(completed: boolean) {
    if (!NativeNotices) {
      return;
    }
    modelStore.enableAutoRelease('reply');
    try {
      if (AppState.currentState === 'active') {
        return;
      }
      if (completed && uiStore.noticeReplies) {
        NativeNotices.replyReady(
          t(this.copy.replyTitle, {name: this.familiar}),
          this.copy.replyBody,
        );
      }
      await modelStore.releaseIfAway();
    } finally {
      // Last, so that Aster stays awake until the model is put away.
      NativeNotices.setWriting('');
      runInAction(() => {
        this.writing = false;
      });
    }
  }

  private get familiar() {
    return (
      palStore.pals.find(pal => pal.id === chatSessionStore.activePalId)
        ?.name ?? 'Aster'
    );
  }
}

export const notices = new Notices();
