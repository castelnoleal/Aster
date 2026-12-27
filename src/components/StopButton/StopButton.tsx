import React, {useContext} from 'react';
import {StyleSheet} from 'react-native';

import {useTheme} from '../../hooks';
import {L10nContext} from '../../utils';
import {AsterIcon} from '../AsterIcon';
import {Press} from '../Motion';

export interface StopButtonProps {
  onPress?: () => void;
  /** Icon colour, for familiars with colours of their own. */
  color?: string;
}

/** Takes Send's place while a reply is being written. */
export const StopButton: React.FC<StopButtonProps> = ({onPress, color}) => {
  const {colors} = useTheme();
  const l10n = useContext(L10nContext);
  return (
    <Press
      testID="stop-button"
      accessibilityRole="button"
      accessibilityLabel={l10n.look.stop}
      onPress={onPress}
      style={[styles.button, {borderColor: color ?? colors.accent.rose}]}>
      <AsterIcon name="stop" size={18} color={color ?? colors.accent.rose} />
    </Press>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 42,
    height: 42,
    borderWidth: 1.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
