import React from 'react';
import {BackHandler} from 'react-native';
import {render} from '@testing-library/react-native';

import {CloseOnBack} from '../CloseOnBack';

describe('CloseOnBack', () => {
  it('closes the sheet on back, and stops listening once it is gone', () => {
    const remove = jest.fn();
    const add = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockReturnValue({remove} as any);
    const first = jest.fn();
    const latest = jest.fn();

    const {rerender, unmount} = render(<CloseOnBack onBack={first} />);
    rerender(<CloseOnBack onBack={latest} />);

    expect(add).toHaveBeenCalledTimes(1);
    expect((add.mock.calls[0][1] as () => boolean)()).toBe(true);
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);

    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
    add.mockRestore();
  });
});
