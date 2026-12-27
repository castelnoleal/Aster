import {StyleSheet} from 'react-native';

import {Theme} from '../../utils/types';

export const styles = ({theme}: {theme: Theme}) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      paddingTop: 4,
      paddingBottom: 14,
      columnGap: 6,
    },
    copyButton: {
      minWidth: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    copyLeading: {
      marginStart: -14,
    },
    textGroup: {
      flexShrink: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 5,
    },
    timing: {
      color: theme.colors.textSecondary,
      fontSize: 11,
    },
    interruptedStatus: {
      color: theme.colors.error,
      fontSize: 11,
    },
  });
