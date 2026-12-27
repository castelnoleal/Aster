import {StyleSheet} from 'react-native';

import {Theme} from '../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {},
    label: {
      color: theme.colors.onSurface,
    },
    description: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
      marginBottom: 8,
    },
    controlRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    sliderContainer: {
      flex: 1,
      marginRight: 8,
    },
    slider: {},
    textInput: {},
    disabledTextInput: {
      opacity: 0.7,
    },
    rangeContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    rangeLabel: {
      ...theme.fonts.bodySmall,
      color: theme.colors.onSurfaceVariant,
    },
    disabledText: {
      color: theme.colors.onSurfaceDisabled,
    },
  });
