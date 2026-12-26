import {I18nManager, StyleSheet} from 'react-native';

import type {Theme} from '../../../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    hero: {
      height: '52%',
      overflow: 'hidden',
      alignItems: 'center',
      backgroundColor: theme.colors.accent.wine,
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
    },
    copy: {
      flex: 1,
    },
    copyContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.l,
      paddingVertical: theme.spacing.m,
    },
    bodyTop: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: theme.spacing.sm,
      paddingBottom: theme.spacing.m,
      paddingTop: theme.spacing.xxl,
      gap: theme.spacing.ml,
    },
    topLeftSlot: {
      position: 'absolute',
      top: 16,
      // Logical start edge: physical left in LTR, physical right in RTL.
      ...(I18nManager.isRTL ? {right: 16} : {left: 16}),
      zIndex: 2,
    },
    bottom: {
      paddingHorizontal: 0,
    },
  });
