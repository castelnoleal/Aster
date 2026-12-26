import React from 'react';
import {act, fireEvent, render} from '@testing-library/react-native';
import {useReducedMotion} from 'react-native-reanimated';

import {FamiliarPortrait} from '..';

const visibleFrames = (screen: ReturnType<typeof render>) =>
  screen.UNSAFE_getAllByType(require('react-native').Image).length;

describe('FamiliarPortrait', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('stops all timers when it leaves the screen', () => {
    const screen = render(
      <FamiliarPortrait
        familiar="vesper"
        form="light"
        name="Vesper"
        size={48}
      />,
    );
    act(() => jest.advanceTimersByTime(20000));
    expect(visibleFrames(screen)).toBe(7);
    screen.unmount();
    // One-shot timers may drain; a leaked loop would keep rescheduling.
    act(() => jest.advanceTimersByTime(20000));
    expect(jest.getTimerCount()).toBe(0);
  });

  it('holds still when reduced motion is on, but still responds', () => {
    (useReducedMotion as jest.Mock).mockReturnValueOnce(true);
    const screen = render(
      <FamiliarPortrait
        familiar="cinder"
        form="full"
        name="Cinder"
        size={48}
      />,
    );
    fireEvent.press(screen.getByLabelText('Cinder'));
    expect(screen.getByTestId('familiar-portrait-cinder-full')).toBeTruthy();
  });

  it('greets, leaps and twirls as taps follow each other', () => {
    const onReact = jest.fn();
    const screen = render(
      <FamiliarPortrait
        familiar="vesper"
        form="light"
        name="Vesper"
        size={122}
        onReact={onReact}
      />,
    );
    const portrait = screen.getByLabelText('Vesper');
    fireEvent.press(portrait);
    fireEvent.press(portrait);
    fireEvent.press(portrait);
    expect(onReact.mock.calls.flat()).toEqual(['greet', 'leap', 'twirl']);
    expect(
      screen.getByTestId('familiar-sparks', {includeHiddenElements: true}),
    ).toBeTruthy();
    act(() => jest.advanceTimersByTime(2000));
    fireEvent.press(portrait);
    expect(onReact).toHaveBeenLastCalledWith('greet');
  });

  it('enjoys being held, and answers the next tap', () => {
    const onReact = jest.fn();
    const screen = render(
      <FamiliarPortrait
        familiar="lyra"
        form="full"
        name="Lyra"
        size={122}
        onReact={onReact}
      />,
    );
    const portrait = screen.getByLabelText('Lyra');
    fireEvent(portrait, 'longPress');
    fireEvent(portrait, 'pressOut');
    fireEvent.press(portrait);
    expect(onReact.mock.calls.flat()).toEqual(['pet', 'greet']);
  });

  it('scatters nothing when reduced motion is on', () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = render(
      <FamiliarPortrait
        familiar="argus"
        form="light"
        name="Argus"
        size={122}
      />,
    );
    fireEvent.press(screen.getByLabelText('Argus'));
    expect(
      screen.queryByTestId('familiar-sparks', {includeHiddenElements: true}),
    ).toBeNull();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });
});
