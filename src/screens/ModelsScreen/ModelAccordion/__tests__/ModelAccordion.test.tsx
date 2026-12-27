import React from 'react';

import {List} from 'react-native-paper';
import {render, fireEvent} from '@testing-library/react-native';

import {ModelAccordion} from '../ModelAccordion';

import {modelStore} from '../../../../store';

describe('ModelAccordion', () => {
  beforeEach(() => {
    modelStore.activeModelId = undefined;
  });

  it('renders the accordion with correct title and children', () => {
    const group = {type: 'Test Group'};
    const {getByText} = render(
      <ModelAccordion group={group} expanded={true} onPress={jest.fn()}>
        <List.Item title="First item" />
        <List.Item title="Second item" />
      </ModelAccordion>,
    );

    expect(getByText('Test Group')).toBeTruthy();
    expect(getByText('First item')).toBeTruthy();
    expect(getByText('Second item')).toBeTruthy();
  });

  it('renders the accordion with correct title and children when expanded is false', () => {
    const group = {type: 'Test Group'};
    const {getByText, queryByText} = render(
      <ModelAccordion group={group} expanded={false} onPress={jest.fn()}>
        <List.Item title="First item" />
        <List.Item title="Second item" />
      </ModelAccordion>,
    );

    expect(getByText('Test Group')).toBeTruthy();
    expect(queryByText('First item')).toBeNull();
    expect(queryByText('Second item')).toBeNull();
  });

  it('calls onPress when the accordion is pressed', () => {
    const mockOnPress = jest.fn();
    const group = {type: 'Test Group'};

    const {getByText} = render(
      <ModelAccordion group={group} expanded={false} onPress={mockOnPress}>
        <List.Item title="Child Item" />
      </ModelAccordion>,
    );

    fireEvent.press(getByText('Test Group'));
    expect(mockOnPress).toHaveBeenCalled();
  });

  it('displays the expanded state correctly', async () => {
    const group = {type: 'Test Group'};

    const {getByText, queryByText, rerender} = render(
      <ModelAccordion group={group} expanded={false} onPress={jest.fn()}>
        <List.Item title="Child Item" />
      </ModelAccordion>,
    );

    expect(queryByText('Child Item')).toBeNull();

    rerender(
      <ModelAccordion group={group} expanded={true} onPress={jest.fn()}>
        <List.Item title="Child Item" />
      </ModelAccordion>,
    );

    expect(getByText('Child Item')).toBeTruthy();
  });
});
