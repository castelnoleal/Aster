import React from 'react';
import {runInAction} from 'mobx';

import {fireEvent, render} from '../../../../jest/test-utils';
import {chatSessionStore, modelStore, palStore, uiStore} from '../../../store';
import {ChatEmptyPlaceholder} from '../ChatEmptyPlaceholder';
import {ChatStarters} from '../ChatStarters';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({navigate: mockNavigate}),
}));

const vesper = {
  id: 'vesper-id',
  type: 'local',
  source: 'local',
  name: 'Vesper',
  systemPrompt: '',
} as any;
const own = {
  ...vesper,
  id: 'own',
  name: 'Biscuit',
  greeting: {text: 'Woof.', suggestedPrompts: ['Fetch the news']},
};

describe('the page before the first word', () => {
  const models = modelStore.models;
  let active: PropertyDescriptor | undefined;
  beforeEach(() => {
    active = Object.getOwnPropertyDescriptor(chatSessionStore, 'activePalId');
    palStore.pals = [vesper, own];
    runInAction(() => {
      uiStore.masterName = '';
      modelStore.activeModelId = 'm';
    });
  });
  afterEach(() => {
    if (active) {
      Object.defineProperty(chatSessionStore, 'activePalId', active);
    }
    runInAction(() => {
      modelStore.models = models;
      modelStore.activeModelId = undefined;
    });
  });
  const lead = (id: string) =>
    Object.defineProperty(chatSessionStore, 'activePalId', {
      get: () => id,
      configurable: true,
    });

  it('always asks where to begin, with or without a model', () => {
    lead(vesper.id);
    runInAction(() => {
      modelStore.activeModelId = undefined;
    });
    const {getByText} = render(<ChatEmptyPlaceholder />);
    expect(getByText('Where shall we begin?')).toBeTruthy();
    expect(getByText('Vesper · Scarlet fox spirit')).toBeTruthy();
  });

  it('uses the name it was given, and a familiar’s own greeting', () => {
    lead(own.id);
    runInAction(() => {
      uiStore.masterName = 'Noel';
    });
    const {getByText} = render(<ChatEmptyPlaceholder />);
    expect(getByText('Where shall we begin, Noel?')).toBeTruthy();
    expect(getByText('Woof.')).toBeTruthy();
  });

  it('starts a sentence for the person to finish', () => {
    const onFill = jest.fn();
    const onReadFile = jest.fn();
    const {getByText} = render(
      <ChatStarters
        pal={vesper}
        onFill={onFill}
        onSend={jest.fn()}
        onReadFile={onReadFile}
      />,
    );
    fireEvent.press(getByText('Plan a task'));
    expect(onFill).toHaveBeenCalledWith('Plan a task: ');
    fireEvent.press(getByText('Read a file'));
    expect(onReadFile).toHaveBeenCalledTimes(1);
  });

  it('sends a familiar’s own prompt as it stands', () => {
    const onSend = jest.fn();
    const {getByText} = render(
      <ChatStarters pal={own} onFill={jest.fn()} onSend={onSend} />,
    );
    fireEvent.press(getByText('Fetch the news'));
    expect(onSend).toHaveBeenCalledWith('Fetch the news');
  });

  it('leads to a first model when there is none', () => {
    runInAction(() => {
      modelStore.models = [];
      modelStore.activeModelId = undefined;
    });
    const {getByTestId, queryByText} = render(
      <ChatStarters pal={vesper} onFill={jest.fn()} onSend={jest.fn()} />,
    );
    expect(queryByText('Plan a task')).toBeNull();
    fireEvent.press(getByTestId('start-download'));
    expect(mockNavigate).toHaveBeenCalledWith('Models');
    fireEvent.press(getByTestId('start-account'));
    expect(mockNavigate).toHaveBeenCalledWith('Connections');
  });
});
