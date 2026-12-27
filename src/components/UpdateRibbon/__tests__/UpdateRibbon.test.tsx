import React from 'react';
import {Platform} from 'react-native';
import {runInAction} from 'mobx';

import {fireEvent, render} from '../../../../jest/test-utils';
import {NoticesPanel} from '../../../screens/SettingsScreen/NoticesPanel';
import {notices} from '../../../services/notices';
import {uiStore} from '../../../store';
import {UpdateRibbon} from '../UpdateRibbon';

const set = (state: typeof notices.state, percent = 0) =>
  runInAction(() => {
    notices.state = state;
    notices.percent = percent;
    notices.allowed = true;
  });

describe('a new version', () => {
  afterEach(() => set('idle'));

  it('stays out of the way until there is one', () => {
    set('latest');
    expect(render(<UpdateRibbon />).toJSON()).not.toHaveProperty(
      'props.testID',
      'update-available',
    );
  });

  it('can be started, watched and finished from the header', () => {
    const update = jest.spyOn(notices, 'update').mockResolvedValue();
    const finish = jest.spyOn(notices, 'finish').mockReturnValue();
    set('available');
    const {getByTestId, getByText, rerender, queryByTestId} = render(
      <UpdateRibbon />,
    );
    fireEvent.press(getByTestId('update-action'));
    expect(update).toHaveBeenCalledTimes(1);

    set('downloading', 42);
    rerender(<UpdateRibbon />);
    expect(getByText('Downloading the update… 42%')).toBeTruthy();
    expect(queryByTestId('update-action')).toBeNull();

    set('ready');
    rerender(<UpdateRibbon />);
    fireEvent.press(getByTestId('update-action'));
    expect(finish).toHaveBeenCalledTimes(1);
  });
});

describe('Updates and notices in settings', () => {
  const os = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'android';
    runInAction(() => {
      Object.assign(uiStore, {
        noticeReplies: true,
        noticeUpdates: true,
        noticeEvening: false,
      });
    });
  });
  afterEach(() => {
    Platform.OS = os;
    set('idle');
  });

  it('switches a notice, asking the phone only when it must', () => {
    const ask = jest.spyOn(notices, 'ask').mockResolvedValue(true);
    set('idle');
    const {getByTestId} = render(<NoticesPanel order={0} />);
    fireEvent.press(getByTestId('settings-noticeReplies'));
    expect(uiStore.noticeReplies).toBe(false);
    fireEvent.press(getByTestId('settings-noticeEvening'));
    expect(uiStore.noticeEvening).toBe(true);
    expect(ask).not.toHaveBeenCalled();
  });

  it('says when the phone blocks notices, and where to change it', () => {
    const open = jest.spyOn(notices, 'openPhoneSettings').mockReturnValue();
    runInAction(() => {
      notices.allowed = false;
    });
    const {getByText} = render(<NoticesPanel order={0} />);
    expect(getByText(/turned off for Aster/)).toBeTruthy();
    fireEvent.press(getByText('Open phone settings'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('checks for an update when asked', () => {
    const check = jest.spyOn(notices, 'check').mockResolvedValue();
    set('noStore');
    const {getByTestId} = render(<NoticesPanel order={0} />);
    expect(getByTestId('settings-update-status')).toHaveTextContent(
      /installed another way/,
    );
    fireEvent.press(getByTestId('settings-check-update'));
    expect(check).toHaveBeenCalledWith(true);
  });
});
