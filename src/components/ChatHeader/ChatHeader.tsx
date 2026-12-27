import React from 'react';
import {observer} from 'mobx-react';

import brand from '../../config/brand.json';
import {AsterHeader} from '../AsterHeader';

/** The chat's header bar. Its engine name opens the chat's own model picker. */
export const ChatHeader: React.FC<{onEnginePress?: () => void}> = observer(
  ({onEnginePress}) => (
    <AsterHeader
      title={brand.shortName}
      titleTestID="chat-header-brand"
      onEnginePress={onEnginePress}
    />
  ),
);
