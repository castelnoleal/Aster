import {StyleSheet} from 'react-native';
import {fontStyles} from '../../utils/theme';
import {Theme} from '../../utils/types';

export const createStyles = ({theme}: {theme: Theme}) =>
  StyleSheet.create({
    sheetContainer: {
      backgroundColor: theme.colors.surface,
      flex: 1,
    },
    handle: {
      backgroundColor: theme.colors.outline,
      width: 40,
      height: 4,
      borderRadius: 2,
    },
    title: {
      fontFamily: theme.typography.headlineH1.fontFamily,
      fontSize: 27,
      lineHeight: 35,
      letterSpacing: -0.4,
      color: theme.colors.onBackground,
      marginHorizontal: 18,
      marginTop: 6,
      marginBottom: 12,
    },
    tabs: {
      flexDirection: 'row',
      alignSelf: 'flex-start',
      marginHorizontal: 18,
      marginBottom: 14,
      padding: 3,
      gap: 2,
      borderWidth: 1,
      borderRadius: 22,
      borderColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
    },
    tab: {
      paddingVertical: 8,
      paddingHorizontal: 18,
      borderRadius: 18,
    },
    activeTab: {backgroundColor: theme.colors.accent.rose},
    tabText: {...fontStyles.medium, color: theme.colors.onSurface},
    activeTabText: {color: theme.colors.accent.onRose},
    list: {paddingHorizontal: 18, gap: 10},
    listItem: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 58,
      gap: 12,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
    },
    activeListItem: {
      backgroundColor: theme.colors.primaryContainer,
      borderColor: theme.colors.accent.rose,
    },
    itemContent: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 12,
    },
    itemMark: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemInitial: {
      fontFamily: theme.typography.headlineH1.fontFamily,
      fontSize: 24,
      lineHeight: 32,
      color: theme.colors.secondary,
    },
    itemTextContent: {flex: 1},
    settingsButton: {padding: 12},
    itemTitle: {
      ...fontStyles.semibold,
      fontSize: 16,
      lineHeight: 22,
      color: theme.colors.onSurface,
    },
    activeItemTitle: {color: theme.colors.onPrimaryContainer},
    itemSubtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.colors.onSurfaceVariant,
    },
    activeItemSubtitle: {color: theme.colors.onPrimaryContainer},
    scrollviewContainer: {
      paddingBottom: theme.spacing.default,
    },
    tabList: {
      flexGrow: 0,
    },
  });
