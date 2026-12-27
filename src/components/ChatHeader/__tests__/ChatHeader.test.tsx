import React from 'react';
import {runInAction} from 'mobx';

import {fireEvent, render} from '../../../../jest/test-utils';
import {chatSessionStore, modelStore, palStore} from '../../../store';
import {ChatBar} from '../ChatBar';
import {ChatHeader} from '../ChatHeader';

const options = {withNavigation: true, withSafeArea: true};

describe('ChatHeader', () => {
  it('says Aster, and which model is answering', () => {
    const open = jest.fn();
    const {getByTestId} = render(<ChatHeader onEnginePress={open} />, options);
    expect(getByTestId('chat-header-brand')).toHaveTextContent('Aster');

    const name = modelStore.activeModel?.name ?? 'No model yet';
    expect(getByTestId('header-engine')).toHaveTextContent(name);
    fireEvent.press(getByTestId('header-engine'));
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe('ChatBar', () => {
  afterEach(() => {
    runInAction(() => {
      chatSessionStore.activeSessionId = null;
    });
  });

  it('is empty before a chat begins', () => {
    runInAction(() => {
      chatSessionStore.activeSessionId = null;
    });
    const {queryByTestId} = render(<ChatBar />, options);
    expect(queryByTestId('chat-title')).toBeNull();
  });

  it('shows the folder and the title of the open chat', () => {
    const pal = palStore.pals[0];
    runInAction(() => {
      chatSessionStore.sessions = [
        {
          id: 's1',
          title: 'Packing for the coast',
          date: '2026-12-28',
          messages: [],
          completionSettings: {},
          activePalId: pal?.id,
        } as any,
      ];
      chatSessionStore.activeSessionId = 's1';
    });
    const {getByTestId} = render(<ChatBar />, options);
    expect(getByTestId('chat-title')).toHaveTextContent(
      'Packing for the coast',
    );
    expect(getByTestId('chat-folder')).toHaveTextContent(
      pal ? `${pal.name}’s chats` : 'All chats',
    );
    expect(getByTestId('chat-menu-button')).toBeTruthy();
  });
});
