import {StyleSheet} from 'react-native';

import type {Theme} from '../../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    portrait: {width: 288, height: 288},
    name: {
      ...theme.typography.headlineH1,
      color: theme.colors.onBackground,
      position: 'absolute',
      top: '50%',
      marginTop: 116,
    },
  });
