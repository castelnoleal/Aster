import React from 'react';
import {Alert, Linking} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';

import {
  fireEvent,
  render as baseRender,
  waitFor,
} from '../../../../jest/test-utils';
import {l10n} from '../../../locales';
import {AboutScreen} from '../AboutScreen';

const render = () =>
  baseRender(<AboutScreen />, {
    withBottomSheetProvider: true,
    withNavigation: true,
  });

jest.mock('react-native-device-info', () => ({
  getVersion: jest.fn().mockReturnValue('1.0.0'),
  getBuildNumber: jest.fn().mockReturnValue('100'),
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  setString: jest.fn(),
}));

const openURL = jest.spyOn(Linking, 'openURL');
jest.spyOn(Alert, 'alert');

describe('AboutScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    openURL.mockResolvedValue(undefined as never);
  });

  it('introduces Aster and says it is not open source', () => {
    const {getByText} = render();

    expect(getByText('Aster AI')).toBeTruthy();
    expect(getByText(l10n.en.about.description)).toBeTruthy();
    expect(getByText(/not open source/)).toBeTruthy();
  });

  it('copies the version', () => {
    const {getByText} = render();

    fireEvent.press(getByText('v1.0.0 (100)'));

    expect(Clipboard.setString).toHaveBeenCalledWith('Version 1.0.0 (100)');
    expect(Alert.alert).toHaveBeenCalled();
  });

  it('offers email and Facebook, and nothing on GitHub', () => {
    const {getByTestId, toJSON} = render();

    fireEvent.press(getByTestId('about-email'));
    fireEvent.press(getByTestId('about-facebook'));

    expect(openURL.mock.calls.flat()).toEqual([
      'mailto:astercompanion@gmail.com',
      'https://facebook.com/AsterAICompanion',
    ]);
    expect(JSON.stringify(toJSON())).not.toContain('castelnoleal');
  });

  it('copies the address when no app can open it', async () => {
    openURL.mockRejectedValueOnce(new Error('no mail app'));
    const {getByTestId} = render();

    fireEvent.press(getByTestId('about-email'));

    await waitFor(() =>
      expect(Clipboard.setString).toHaveBeenCalledWith(
        'astercompanion@gmail.com',
      ),
    );
  });

  it.each(['privacy', 'terms'])('shows the %s inside the app', document => {
    const {getByTestId} = render();

    fireEvent.press(getByTestId(`about-${document}`));

    expect(getByTestId(`legal-${document}`)).toBeTruthy();
    expect(openURL).not.toHaveBeenCalled();
  });

  it('keeps the third-party notices readable offline', () => {
    const {getByTestId, getByText} = render();

    fireEvent.press(getByTestId('about-notices'));

    expect(getByTestId('about-notices-sheet')).toBeTruthy();
    expect(getByText(/Copyright \(c\) 2024 Asghar Ghorbani/)).toBeTruthy();
    expect(getByText(l10n.en.about.phononNoticesCredit)).toBeTruthy();
    expect(openURL).not.toHaveBeenCalled();
  });
});
