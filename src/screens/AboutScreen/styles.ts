import {StyleSheet} from 'react-native';
import {EdgeInsets} from 'react-native-safe-area-context';
import {fontStyles} from '../../utils/theme';
import {Theme} from '../../utils/types';

export const createStyles = (theme: Theme, insets: EdgeInsets) => {
  const {colors} = theme;
  const serif = {
    fontFamily: theme.typography.headlineH1.fontFamily,
    color: colors.onSurface,
    letterSpacing: -0.4,
  };
  return StyleSheet.create({
    safeArea: {flex: 1, backgroundColor: colors.background},
    container: {
      flexGrow: 1,
      gap: 16,
      padding: 16,
      paddingBottom: 24 + insets.bottom,
    },
    panel: {
      gap: 10,
      padding: 20,
      borderWidth: 1,
      borderRadius: 16,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    portrait: {
      width: 104,
      height: 104,
      borderRadius: 52,
      borderWidth: 2,
      borderColor: colors.accent.rose,
      backgroundColor: colors.accent.wine,
      overflow: 'hidden',
    },
    name: {...serif, fontSize: 28, lineHeight: 36, marginTop: 4},
    heading: {...serif, fontSize: 24, lineHeight: 31},
    body: {fontSize: 15, lineHeight: 23, color: colors.onSurfaceVariant},
    version: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 8,
      minHeight: 42,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: colors.outline,
      backgroundColor: colors.accent.field,
    },
    versionText: {fontSize: 14, color: colors.onSurface},
    rows: {gap: 8, marginTop: 4},
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 48,
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: colors.outline,
      backgroundColor: colors.accent.field,
    },
    rowPressed: {backgroundColor: colors.primaryContainer},
    rowWords: {flex: 1, gap: 2},
    rowLabel: {...fontStyles.semibold, fontSize: 15, color: colors.onSurface},
    rowValue: {fontSize: 14, lineHeight: 20, color: colors.onSurfaceVariant},
    storyButton: {alignSelf: 'flex-start'},
    engine: {fontSize: 12, color: colors.onSurfaceVariant, marginTop: 4},
    noticesContent: {padding: 16, paddingBottom: insets.bottom + 16},
    noticesCredit: {
      ...theme.fonts.bodyMedium,
      color: colors.onSurface,
      marginBottom: 16,
    },
    noticesText: {...theme.fonts.bodySmall, color: colors.onSurfaceVariant},
  });
};
