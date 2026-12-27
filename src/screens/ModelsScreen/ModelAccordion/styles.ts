import {StyleSheet} from 'react-native';
import {Theme} from '../../../utils';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    accordion: {
      backgroundColor: theme.colors.background,
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    accordionTitle: {
      fontFamily: theme.typography.headlineH1.fontFamily,
      color: theme.colors.onBackground,
      fontSize: 22,
      lineHeight: 29,
      letterSpacing: -0.4,
    },
    accordionDescription: {
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
    },
  });
