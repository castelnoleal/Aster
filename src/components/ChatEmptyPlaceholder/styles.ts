import {StyleSheet} from 'react-native';
import {Theme} from '../../utils/types';

export const createStyles = ({theme}: {theme: Theme}) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 32,
      gap: theme.spacing.default,
    },
    title: {
      color: theme.colors.onSurface,
      textAlign: 'center',
      marginBottom: 8,
      fontFamily: theme.typography.headlineH1.fontFamily,
      fontSize: 28,
      lineHeight: 36,
      letterSpacing: -0.6,
    },
    description: {
      color: theme.colors.onSurfaceVariant,
      textAlign: 'center',
      ...theme.fonts.bodyMedium,
    },
    begin: {
      fontSize: 33,
      lineHeight: 42,
      letterSpacing: -0.8,
      fontFamily: theme.typography.headlineH1.fontFamily,
      color: theme.colors.onSurface,
      textAlign: 'center',
    },
    button: {
      minWidth: 200,
    },
    logo: {
      width: 112,
      height: 112,
      borderRadius: 30,
    },
  });
