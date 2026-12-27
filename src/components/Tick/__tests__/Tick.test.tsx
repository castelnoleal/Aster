import React from 'react';

import {fireEvent, render} from '../../../../jest/test-utils';
import {Tick} from '../Tick';

describe('Tick', () => {
  it('answers with the other value', () => {
    const onValueChange = jest.fn();
    const {getByTestId, rerender} = render(
      <Tick testID="t" value={false} onValueChange={onValueChange} />,
    );
    fireEvent.press(getByTestId('t'));
    expect(onValueChange).toHaveBeenLastCalledWith(true);
    rerender(<Tick testID="t" value onValueChange={onValueChange} />);
    expect(getByTestId('t').props.accessibilityState.checked).toBe(true);
    fireEvent.press(getByTestId('t'));
    expect(onValueChange).toHaveBeenLastCalledWith(false);
  });

  it('does nothing while it is off limits', () => {
    const onValueChange = jest.fn();
    const {getByTestId} = render(
      <Tick testID="t" disabled onValueChange={onValueChange} />,
    );
    fireEvent.press(getByTestId('t'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
