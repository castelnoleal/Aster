import {StyleSheet} from 'react-native';

import {Theme} from '../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      borderWidth: 1,
      borderColor: theme.colors.outline,
      borderRadius: 8,
      borderTopStartRadius: 8,
      borderTopEndRadius: 8,
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
      alignSelf: 'stretch',
      backgroundColor: theme.colors.accent.field,
    },
    label: {
      marginBottom: 7,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.onSurface,
    },
    input: {
      backgroundColor: 'transparent',
    },
    placeholder: {
      opacity: 0.3,
    },
    divider: {
      width: 330,
      height: 0.33,
      backgroundColor: theme.colors.outlineVariant,
      marginLeft: 20,
    },
  });
