import {StyleSheet} from 'react-native';

import type {Theme} from '../../../../utils/types';

export const createStyles = (
  theme: Theme,
  selected: boolean,
  recommended: boolean,
) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.ml,
      borderRadius: theme.radius.l,
      borderWidth: 1,
      borderColor: recommended
        ? theme.colors.accent.rose
        : theme.colors.outline,
      backgroundColor: recommended
        ? theme.colors.primaryContainer
        : theme.colors.surface,
      marginBottom: theme.spacing.s,
      // Card drop shadow — Figma "Subtle Shadow" 0/2/4 8% black.
      shadowColor: theme.colors.shadow,
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 0.08,
      shadowRadius: 2,
      elevation: 2,
    },
    radio: {
      // 16×16 ring, active variant: 1.5px secondary
      // border + 8px inner dot. Default: 1px light-grey border.
      width: 16,
      height: 16,
      borderRadius: 16,
      borderWidth: selected ? 1.5 : 1,
      borderColor: selected
        ? theme.colors.secondary
        : theme.colors.outlineVariant,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioDot: {
      width: 8,
      height: 8,
      borderRadius: 8,
      backgroundColor: theme.colors.secondary,
    },
    body: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.s,
    },
    title: {
      ...theme.typography.titleS,
      color: theme.colors.onBackground,
    },
    subtitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    subtitle: {
      ...theme.typography.captionS,
      color: theme.colors.onBackground,
      opacity: 0.7,
    },
    badge: {
      paddingHorizontal: theme.spacing.s,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.xs,
      backgroundColor: theme.colors.accent.rose,
    },
    badgeText: {
      ...theme.typography.captionM,
      fontWeight: '500',
      color: theme.colors.accent.onRose,
    },
  });
