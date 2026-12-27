import React from 'react';
import {Alert} from 'react-native';

import {fireEvent, render, waitFor} from '../../../../../../jest/test-utils';
import {createPal} from '../../../../../../jest/fixtures/pals';
import {palStore} from '../../../../../store';
import {activatePalWithModel} from '../../../../../utils/activatePal';
import {exportPal} from '../../../../../utils/exportUtils';
import {FamiliarTile} from '../FamiliarTile';

jest.mock('../../../../../utils/activatePal', () => ({
  activatePalWithModel: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../../../../utils/exportUtils', () => ({
  exportPal: jest.fn().mockResolvedValue(undefined),
}));

const vesper = createPal({id: 'v', name: 'Vesper', description: 'A fox.'});
const show = (onEdit = jest.fn()) =>
  render(<FamiliarTile pal={vesper} onEdit={onEdit} />, {withNavigation: true});

describe('FamiliarTile', () => {
  it('names the familiar and what it is', () => {
    const {getByText} = show();
    expect(getByText('Vesper')).toBeTruthy();
    expect(getByText('Scarlet fox spirit')).toBeTruthy();
    expect(getByText('A fox.')).toBeTruthy();
  });

  it('opens a chat, edits and shares', async () => {
    const onEdit = jest.fn();
    const {getByTestId} = show(onEdit);

    fireEvent.press(getByTestId('familiar-chat-v'));
    fireEvent.press(getByTestId('familiar-edit-v'));
    fireEvent.press(getByTestId('familiar-share-v'));

    await waitFor(() => expect(exportPal).toHaveBeenCalledWith('v'));
    expect(activatePalWithModel).toHaveBeenCalledWith(
      vesper,
      expect.anything(),
    );
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('deletes only after confirmation', () => {
    const remove = jest
      .spyOn(palStore, 'deletePal')
      .mockResolvedValue(undefined as never);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const {getByTestId} = show();

    fireEvent.press(getByTestId('familiar-delete-v'));
    expect(remove).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2]!;
    buttons.find(button => button.style === 'destructive')!.onPress!();
    expect(remove).toHaveBeenCalledWith('v');
  });
});
