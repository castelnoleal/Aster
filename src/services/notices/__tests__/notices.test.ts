import {AppRegistry, AppState, DeviceEventEmitter} from 'react-native';
import {runInAction} from 'mobx';

jest.mock('../../../specs/NativeNotices', () => ({
  __esModule: true,
  default: {
    isAllowed: jest.fn(),
    configure: jest.fn(),
    setWriting: jest.fn(),
    replyReady: jest.fn(),
    openSettings: jest.fn(),
    checkUpdate: jest.fn(),
    startUpdate: jest.fn(),
    finishUpdate: jest.fn(),
  },
}));
const mockRequest = jest.fn();
jest.mock('../../../utils/androidPermission', () => ({
  requestNotices: () => mockRequest(),
}));

import NativeNotices from '../../../specs/NativeNotices';
import {modelStore, uiStore} from '../../../store';
import {notices} from '..';

const native = NativeNotices as unknown as Record<string, jest.Mock>;
const settle = async () => {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
  }
};

describe('notices', () => {
  let keepAwake: (data: any) => Promise<void>;

  beforeEach(() => {
    native.isAllowed.mockResolvedValue(true);
    native.checkUpdate.mockResolvedValue({status: 'latest', version: 0});
    native.startUpdate.mockResolvedValue(true);
    mockRequest.mockResolvedValue(true);
    runInAction(() => {
      Object.assign(uiStore, {
        noticeReplies: true,
        noticeUpdates: true,
        noticeEvening: false,
        noticesAsked: false,
        offeredVersion: 0,
        isStoryVisible: false,
        hasCompletedOnboarding: true,
      });
      notices.state = 'idle';
    });
  });

  it('plans its notices and asks the phone once, with the model kept', async () => {
    jest.useFakeTimers();
    const register = jest.spyOn(AppRegistry, 'registerHeadlessTask');
    notices.start();
    expect(register.mock.calls[0][0]).toBe('AsterWriting');
    keepAwake = register.mock.calls[0][1]();
    expect(native.configure).toHaveBeenCalledWith(
      expect.objectContaining({
        updates: true,
        evening: false,
        updateTitle: 'A new Aster is ready',
        eveningLines: expect.arrayContaining([expect.any(String)]),
      }),
    );
    jest.advanceTimersByTime(2000);
    jest.useRealTimers();
    await settle();
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(modelStore.disableAutoRelease).toHaveBeenCalledWith('notices');
    expect(modelStore.enableAutoRelease).toHaveBeenCalledWith('notices');
    expect(uiStore.noticesAsked).toBe(true);
    await settle();
    expect(native.checkUpdate).toHaveBeenCalled();
  });

  it('opens the store window once for each new version', async () => {
    native.checkUpdate.mockResolvedValue({status: 'available', version: 12});
    await notices.check();
    expect(notices.state).toBe('available');
    expect(native.startUpdate).toHaveBeenCalledTimes(1);
    await notices.check();
    expect(native.startUpdate).toHaveBeenCalledTimes(1);
  });

  it('follows a download to the end', () => {
    DeviceEventEmitter.emit('AsterUpdate', {
      status: 'downloading',
      percent: 40,
    });
    expect([notices.state, notices.percent]).toEqual(['downloading', 40]);
    DeviceEventEmitter.emit('AsterUpdate', {status: 'ready', percent: 100});
    expect(notices.state).toBe('ready');
    notices.finish();
    expect(native.finishUpdate).toHaveBeenCalledTimes(1);
    DeviceEventEmitter.emit('AsterUpdate', {status: 'stopped', percent: 0});
    expect(notices.state).toBe('available');
  });

  it('says so when a requested check fails, and stays quiet otherwise', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    native.checkUpdate.mockRejectedValue(new Error('offline'));
    await notices.check();
    expect(notices.state).toBe('idle');
    await notices.check(true);
    expect(notices.state).toBe('failed');
  });

  const at = (state: string) =>
    Object.defineProperty(AppState, 'currentState', {
      value: state,
      configurable: true,
    });

  it('keeps the model while a reply is written, and frees it after', async () => {
    at('active');
    notices.replyStarted();
    expect(modelStore.disableAutoRelease).toHaveBeenCalledWith('reply');
    expect(native.setWriting).toHaveBeenLastCalledWith(
      expect.stringContaining('is writing'),
    );
    await notices.replyFinished(true);
    expect(modelStore.enableAutoRelease).toHaveBeenCalledWith('reply');
    expect(native.setWriting).toHaveBeenLastCalledWith('');
    expect(modelStore.releaseIfAway).not.toHaveBeenCalled();
  });

  it('stays awake until the reply has ended and the model is put away', async () => {
    let awake = true;
    let putAway = () => {};
    (modelStore.releaseIfAway as jest.Mock).mockReturnValueOnce(
      new Promise<void>(resolve => {
        putAway = resolve;
      }),
    );
    at('background');
    notices.replyStarted();
    keepAwake({}).then(() => {
      awake = false;
    });
    const ending = notices.replyFinished(true);
    await settle();
    expect(awake).toBe(true);
    putAway();
    await ending;
    await settle();
    expect(awake).toBe(false);
    expect(native.setWriting).toHaveBeenLastCalledWith('');
    at('active');
  });

  it('announces a finished reply only when Aster is not on the screen', async () => {
    at('active');
    await notices.replyFinished(true);
    expect(native.replyReady).not.toHaveBeenCalled();
    at('background');
    await notices.replyFinished(true);
    expect(native.replyReady).toHaveBeenCalledWith(
      expect.stringContaining('has answered'),
      'Open Aster to read it.',
    );
    expect(modelStore.releaseIfAway).toHaveBeenCalledTimes(1);

    await notices.replyFinished(false);
    runInAction(() => {
      uiStore.noticeReplies = false;
    });
    notices.replyStarted();
    await notices.replyFinished(true);
    expect(native.replyReady).toHaveBeenCalledTimes(1);
    expect(modelStore.disableAutoRelease).not.toHaveBeenCalledWith('reply');
    at('active');
  });
});
