import React from 'react';

import {act, fireEvent, render, waitFor} from '../../../../jest/test-utils';
import {connectionsStore} from '../../../store';
import {ConnectionsScreen} from '../ConnectionsScreen';

const store = connectionsStore as any;

describe('ConnectionsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    store.serverOf.mockReturnValue(undefined);
    store.account = undefined;
    store.accountRequest = undefined;
  });

  it('starts with nothing connected and every service optional', () => {
    const {getByTestId, getByText} = render(<ConnectionsScreen />, {
      withNavigation: true,
    });
    for (const id of ['account', 'chatgpt', 'anthropic', 'github', 'openai']) {
      expect(getByTestId(`connection-${id}`)).toBeTruthy();
    }
    expect(getByText(/works without connecting anything/)).toBeTruthy();
    expect(store.connectChatGpt).not.toHaveBeenCalled();
    expect(store.beginAccount).not.toHaveBeenCalled();
  });

  it('connects Claude with the typed key and clears it from the screen', async () => {
    const {getByTestId} = render(<ConnectionsScreen />, {withNavigation: true});
    const field = getByTestId('connection-anthropic-input');
    expect(field.props.secureTextEntry).toBe(true);
    fireEvent.changeText(field, 'my-key');
    await act(async () => {
      fireEvent.press(getByTestId('connection-anthropic-connect'));
    });
    expect(store.connectKey).toHaveBeenCalledWith('Anthropic', 'my-key');
    await waitFor(() =>
      expect(getByTestId('connection-anthropic-input').props.value).toBe(''),
    );
  });

  it('shows why a connection failed and keeps the key to correct', async () => {
    store.connectKey.mockRejectedValueOnce(new Error('Unauthorized'));
    const {getByTestId, findByText} = render(<ConnectionsScreen />, {
      withNavigation: true,
    });
    fireEvent.changeText(getByTestId('connection-openai-input'), 'bad');
    await act(async () => {
      fireEvent.press(getByTestId('connection-openai-connect'));
    });
    expect(await findByText(/Unauthorized/)).toBeTruthy();
    expect(getByTestId('connection-openai-input').props.value).toBe('bad');
  });

  it('asks for the code only after sign-in was started', () => {
    const first = render(<ConnectionsScreen />, {withNavigation: true});
    expect(first.queryByTestId('account-code')).toBeNull();
    first.unmount();
    store.accountRequest = 'a1b2c3d4';
    const second = render(<ConnectionsScreen />, {withNavigation: true});
    expect(second.getByTestId('account-code')).toBeTruthy();
    expect(second.getByText(/a1b2c3d4/)).toBeTruthy();
  });
});
