import React from 'react';

import {fireEvent, render} from '../../../../../jest/test-utils';
import {uiStore} from '../../../../store';
import {StoryOverlay} from '../StoryOverlay';

const store = uiStore as any;

describe('StoryOverlay', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    store.masterName = '';
  });

  it('reads through four pages and returns to the app, not to setup', () => {
    const {getByTestId, getByText} = render(<StoryOverlay />);
    for (const page of [1, 2, 3, 4]) {
      expect(getByTestId(`onboarding-screen-${page}`)).toBeTruthy();
      expect(store.closeStory).not.toHaveBeenCalled();
      if (page === 4) {
        expect(getByText('Return to your diary')).toBeTruthy();
      }
      fireEvent.press(getByTestId('onboarding-primary'));
    }
    expect(store.closeStory).toHaveBeenCalledTimes(1);
    expect(store.completeOnboarding).not.toHaveBeenCalled();
  });

  it('can be left at once', () => {
    const {getByText} = render(<StoryOverlay />);
    fireEvent.press(getByText('Skip'));
    expect(store.closeStory).toHaveBeenCalled();
    expect(store.completeOnboarding).not.toHaveBeenCalled();
  });

  it('greets by name and takes a new one', () => {
    store.masterName = 'Noel';
    const {getByTestId, getByText} = render(<StoryOverlay />);
    expect(getByText('Welcome back, Noel')).toBeTruthy();
    fireEvent.press(getByTestId('onboarding-primary'));
    fireEvent.changeText(getByTestId('onboarding-name'), 'Mei');
    expect(store.setMasterName).toHaveBeenCalledWith('Mei');
  });
});
