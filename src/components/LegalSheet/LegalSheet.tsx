import React, {useContext} from 'react';
import {StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';

import legal from '../../assets/licenses/legal.json';
import {useTheme} from '../../hooks';
import {L10nContext} from '../../utils';
import {Sheet} from '../Sheet';

export type LegalDocument = keyof typeof legal;

/** The privacy policy or terms, bundled so they can be read offline. */
export const LegalSheet: React.FC<{
  document: LegalDocument | null;
  onClose: () => void;
}> = ({document, onClose}) => {
  const {colors, typography} = useTheme();
  const l10n = useContext(L10nContext);
  if (!document) {
    return null;
  }
  return (
    <Sheet
      title={
        document === 'privacy'
          ? l10n.about.privacyPolicy
          : l10n.about.termsOfService
      }
      isVisible
      displayFullHeight
      onClose={onClose}>
      <Sheet.ScrollView
        contentContainerStyle={styles.content}
        testID={`legal-${document}`}>
        {legal[document].map((block, index) => (
          <Text
            key={index}
            selectable
            accessibilityRole={block.heading ? 'header' : undefined}
            style={
              block.heading
                ? [
                    styles.heading,
                    {
                      color: colors.onBackground,
                      fontFamily: typography.headlineH1.fontFamily,
                    },
                  ]
                : [styles.body, {color: colors.onSurfaceVariant}]
            }>
            {block.text}
          </Text>
        ))}
      </Sheet.ScrollView>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  content: {paddingHorizontal: 20, paddingBottom: 40, gap: 12},
  heading: {fontSize: 20, lineHeight: 27, marginTop: 10},
  body: {fontSize: 15, lineHeight: 23},
});
