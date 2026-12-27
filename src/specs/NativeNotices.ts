import type {TurboModule} from 'react-native';
import {Platform, TurboModuleRegistry} from 'react-native';

export interface NoticeSettings {
  updates: boolean;
  evening: boolean;
  updateTitle: string;
  updateBody: string;
  eveningTitle: string;
  eveningLines: Array<string>;
}

export interface UpdateAnswer {
  /** latest, available, ready or noStore */
  status: string;
  version: number;
}

export interface Spec extends TurboModule {
  addListener(eventName: string): void;
  removeListeners(count: number): void;

  isAllowed(): Promise<boolean>;
  configure(settings: NoticeSettings): void;
  replyReady(title: string, body: string): void;
  openSettings(): void;

  checkUpdate(): Promise<UpdateAnswer>;
  startUpdate(): Promise<boolean>;
  finishUpdate(): void;
}

const NativeNotices: Spec | null =
  Platform.OS === 'android'
    ? (TurboModuleRegistry.get<Spec>('NoticesModule') ?? null)
    : null;

export default NativeNotices;
