import {StyleSheet} from 'react-native';

import {fontStyles} from '../../utils/theme';
import type {Theme} from '../../utils/types';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    sidebarContainer: {
      flex: 1,
      backgroundColor: '#191516',
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      marginLeft: 22,
      marginRight: 10,
      marginTop: 20,
      marginBottom: 22,
    },
    brandName: {
      flex: 1,
      fontSize: 30,
      lineHeight: 38,
      letterSpacing: -1,
      fontFamily: theme.typography.headlineH1.fontFamily,
    },
    close: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    newChat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: 44,
      marginHorizontal: 16,
      marginBottom: 20,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: theme.colors.accent.rose,
    },
    newChatText: {
      ...fontStyles.semibold,
      fontSize: 16,
      lineHeight: 22,
      color: theme.colors.accent.onRose,
    },
    nav: {gap: 4, marginHorizontal: 16},
    navItem: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    navActive: {backgroundColor: '#402E32'},
    navText: {fontSize: 16, lineHeight: 22, color: '#EFDCDD'},
    caption: {
      ...fontStyles.medium,
      marginTop: 24,
      marginBottom: 8,
      marginHorizontal: 25,
      fontSize: 12,
      lineHeight: 18,
      letterSpacing: 1.6,
      textTransform: 'uppercase',
      color: '#C7ADB0',
    },
    folder: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginHorizontal: 16,
      paddingHorizontal: 12,
      borderRadius: 8,
    },
    folderText: {
      flexShrink: 1,
      fontSize: 14,
      lineHeight: 20,
      color: '#EFDCDD',
    },
    footer: {
      marginHorizontal: 16,
      paddingHorizontal: 9,
      paddingTop: 15,
      paddingBottom: 20,
      borderTopWidth: 1,
      borderTopColor: '#47393A',
      color: '#C7ADB0',
      fontSize: 13,
    },
    contentWrapper: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
    },
    sessionDrawerItem: {
      marginLeft: 16,
      marginRight: 16,
      height: 42,
      borderRadius: 10,
    },
    drawerSection: {
      marginTop: 6,
    },
    dateLabel: {
      paddingLeft: 25,
      paddingVertical: 8,
      color: theme.colors.onSurfaceVariant,
      fontSize: 12,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    },
    scrollViewContent: {
      flexGrow: 1,
      paddingBottom: 16,
    },
    mainContent: {
      flex: 1,
    },
    menu: {
      width: 170,
    },
    sessionItem: {
      position: 'relative',
    },
    sessionTouchable: {
      flex: 1,
    },
    // Selection mode styles
    selectionModeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
    },
    selectedCountText: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.onSurface,
      flex: 1,
      textAlign: 'center',
    },
    sessionItemContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
    },
    sessionCheckbox: {
      marginLeft: 8,
      marginRight: 4,
    },
    menuDivider: {
      marginVertical: 4,
    },
    // Header action buttons (export, delete icons)
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
    },
    headerActionButton: {
      padding: 4,
    },
    headerActionButtonDisabled: {
      opacity: 0.4,
    },
    // Select all row
    selectAllRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.colors.surface,
    },
    selectAllCheckbox: {
      marginRight: 12,
    },
    selectAllText: {
      fontSize: 16,
      color: theme.colors.onSurface,
    },
    selectAllDivider: {
      backgroundColor: theme.colors.outline,
      opacity: 0.3,
    },
  });
