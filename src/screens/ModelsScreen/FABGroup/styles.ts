import {StyleSheet} from 'react-native';

import {Theme} from '../../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fab: {
      bottom: 0,
      right: 16,
      borderRadius: 14,
      backgroundColor: theme.colors.accent.key,
    },
    actionButton: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
    },
    icon: {
      width: 24,
      height: 24,
    },
  });
