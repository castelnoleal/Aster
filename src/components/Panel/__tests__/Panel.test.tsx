import React from 'react';
import {Text} from 'react-native';

import {fireEvent, render} from '../../../../jest/test-utils';
import {Fold, Panel, PanelRow} from '../Panel';

describe('Panel', () => {
  it('shows its title, note, badge and controls', () => {
    const {getByText} = render(
      <Panel title="Claude" kicker="Direct" note="A line" badge="Beta">
        <Text>Inside</Text>
      </Panel>,
    );
    for (const words of ['Claude', 'Direct', 'A line', 'Beta', 'Inside']) {
      expect(getByText(words)).toBeTruthy();
    }
  });

  it('keeps a fold closed until its title is touched', () => {
    const {getByTestId, queryByText} = render(
      <Fold title="Engine" testID="engine">
        <Text>Inside</Text>
      </Fold>,
    );
    const toggle = getByTestId('engine-toggle');
    expect(queryByText('Inside')).toBeNull();
    expect(toggle.props.accessibilityState.expanded).toBe(false);
    fireEvent.press(toggle);
    expect(queryByText('Inside')).toBeTruthy();
    fireEvent.press(toggle);
    expect(queryByText('Inside')).toBeNull();
  });

  it('leads somewhere from a row', () => {
    const onPress = jest.fn();
    const {getByTestId} = render(
      <PanelRow
        testID="row"
        label="Models"
        value="2 ready"
        onPress={onPress}
      />,
    );
    fireEvent.press(getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
