import {StyleSheet} from 'react-native';
import {Theme} from '../../utils/types';

export const createStyles = ({theme}: {theme: Theme}) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      gap: 18,
      paddingHorizontal: 8,
      marginBottom: 24,
    },
    begin: {
      fontSize: 38,
      lineHeight: 44,
      letterSpacing: -1.6,
      fontFamily: theme.typography.headlineH1.fontFamily,
      color: theme.colors.onSurface,
      textAlign: 'center',
    },
    description: {
      marginTop: 8,
      fontSize: 15,
      lineHeight: 22,
      color: theme.colors.onSurfaceVariant,
      textAlign: 'center',
    },
    starters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginTop: 20,
    },
    starter: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderRadius: 22,
      borderColor: theme.colors.outline,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    starterText: {
      flexShrink: 1,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.onSurface,
    },
    needModel: {marginTop: 20, gap: 14, alignItems: 'center'},
    needModelText: {
      maxWidth: 320,
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
      color: theme.colors.onSurfaceVariant,
    },
    choices: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
  });
