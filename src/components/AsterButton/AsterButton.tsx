import React from 'react';
import {Button as PaperButton, type ButtonProps} from 'react-native-paper';

import {useTheme} from '../../hooks/useTheme';

/** Aster's button: ink or wine when filled, a quiet bordered panel otherwise. */
export const Button: React.FC<ButtonProps> = ({
  mode = 'text',
  buttonColor,
  textColor,
  style,
  labelStyle,
  ...props
}) => {
  const {colors} = useTheme();
  const filled = mode === 'contained' || mode === 'elevated';
  const quiet = mode === 'outlined' || mode === 'contained-tonal';
  return (
    <PaperButton
      {...props}
      mode={mode}
      buttonColor={
        buttonColor ??
        (filled
          ? colors.accent.key
          : mode === 'contained-tonal'
            ? colors.secondaryContainer
            : quiet
              ? 'transparent'
              : undefined)
      }
      textColor={
        props.disabled
          ? undefined
          : (textColor ??
            (filled
              ? colors.accent.onKey
              : quiet
                ? colors.onSurface
                : undefined))
      }
      style={[quiet && {borderWidth: 1, borderColor: colors.outline}, style]}
      labelStyle={[{fontSize: 15, letterSpacing: 0}, labelStyle]}
    />
  );
};
