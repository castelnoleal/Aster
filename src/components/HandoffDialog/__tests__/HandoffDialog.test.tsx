import React from 'react';
import {act, fireEvent} from '@testing-library/react-native';
import {Keyboard} from 'react-native';

import {render} from '../../../../jest/test-utils';
import {
  chatSessionStore,
  palStore,
  projectStore,
  uiStore,
} from '../../../store';
import type {Pal} from '../../../types/pal';
import {HandoffDialog, useHandoff} from '../HandoffDialog';

const vesper = {id: 'v', name: 'Vesper', source: 'local'} as Pal;
const cinder = {id: 'c', name: 'Cinder', source: 'local'} as Pal;
const CODE = {type: 'text' as const, text: 'Help me debug this python script'};

let send: ReturnType<typeof useHandoff>['beforeSend'];
const Harness = ({pal}: {pal?: Pal}) => {
  const {offer, answer, beforeSend} = useHandoff(pal);
  send = beforeSend;
  return <HandoffDialog offer={offer} onAnswer={answer} />;
};

describe('familiar handoff', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    uiStore.handoffHints = true;
    (projectStore as any).active = undefined;
    (chatSessionStore as any).setActivePal = jest.fn();
    (palStore as any).ensureFamiliar = jest.fn().mockResolvedValue(cinder);
  });

  const start = (pal?: Pal) => render(<Harness pal={pal} />, {});

  it('changes nothing until the user agrees', async () => {
    const screen = start(vesper);
    let settled = false;
    await act(async () => {
      send(CODE).then(() => (settled = true));
    });
    expect(settled).toBe(false);
    expect(chatSessionStore.setActivePal).not.toHaveBeenCalled();
    expect(screen.getByText('Bring in Cinder?')).toBeTruthy();
  });

  it('closes the keyboard, which would cover the answers', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    start(vesper);
    await act(async () => {
      send(CODE);
    });
    expect(dismiss).toHaveBeenCalledTimes(1);
    dismiss.mockRestore();
  });

  it('hands over the chat and the project lead on accept', async () => {
    (projectStore as any).active = {id: 'p1', name: 'Site'};
    const screen = start(vesper);
    let sent!: Promise<boolean>;
    await act(async () => {
      sent = send(CODE);
    });
    fireEvent.press(screen.getByTestId('handoff-accept'));
    await expect(sent).resolves.toBe(true);
    expect(chatSessionStore.setActivePal).toHaveBeenCalledWith('c');
    expect(projectStore.setOwner).toHaveBeenCalledWith('p1', 'c');
  });

  it('sends to the same familiar on decline', async () => {
    const screen = start(vesper);
    let sent!: Promise<boolean>;
    await act(async () => {
      sent = send(CODE);
    });
    fireEvent.press(screen.getByTestId('handoff-decline'));
    await expect(sent).resolves.toBe(true);
    expect(chatSessionStore.setActivePal).not.toHaveBeenCalled();
  });

  it.each([
    ['suggestions are off', vesper, () => (uiStore.handoffHints = false)],
    ['a custom pal leads', {...vesper, name: 'Mine'} as Pal, () => {}],
    ['no pal is selected', undefined, () => {}],
  ])('sends straight away when %s', async (_label, pal, prepare) => {
    prepare();
    start(pal);
    await expect(send(CODE)).resolves.toBe(true);
  });
});
