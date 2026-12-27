import {StyleSheet} from 'react-native';

import type {Theme} from '../../../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      width: '100%',
      maxWidth: 362,
      gap: theme.spacing.s,
    },
    cell: {
      // Two per row at any phone width: the basis leaves room for the gap.
      flexBasis: '45%',
      flexGrow: 1,
      minHeight: 160,
    },
    chip: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    chipElse: {
      backgroundColor: 'transparent',
      borderStyle: 'dashed',
      borderColor: theme.colors.outlineVariant,
    },
    chipSelected: {
      borderColor: theme.colors.accent.rose,
      backgroundColor: theme.colors.secondaryContainer,
    },
    label: {
      ...theme.typography.titleS,
      color: theme.colors.onBackground,
      textAlign: 'center',
      width: '100%',
    },
    description: {
      ...theme.typography.bodyS,
      color: theme.colors.onBackground,
      opacity: 0.7,
      textAlign: 'center',
      width: '100%',
    },
    textBlock: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      width: '100%',
    },
  });
