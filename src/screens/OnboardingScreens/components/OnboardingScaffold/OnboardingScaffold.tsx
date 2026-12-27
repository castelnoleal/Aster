import React from 'react';
import {ScrollView, View} from 'react-native';
import {KeyboardAvoidingView} from 'react-native-keyboard-controller';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';

import {useTheme} from '../../../../hooks';
import {createStyles} from './styles';

export type OnboardingScaffoldProps = {
  /** 1-based screen index used for the testID. */
  step: 1 | 2 | 3 | 4 | 5 | 6;
  /** Top-left slot — screen-5 in-header Back chevron (only consumer). */
  topLeft?: React.ReactNode;
  /**
   * Artwork for screens 1–4. It fills a wine panel across the top of the
   * screen, below the step indicator, with the content underneath.
   */
  hero?: React.ReactNode;
  /**
   * `content` slot — eyebrow + title + body + any additional
   * children (chip grid, model radios, etc). Centered as a single
   * block under the illustration.
   */
  content: React.ReactNode;
  /** Bottom bar (Back + primary). Null on screen 5. */
  bottomBar?: React.ReactNode;
};

// Room for the step indicator and Skip above the artwork.
const HERO_CHROME = 52;

export const OnboardingScaffold: React.FC<OnboardingScaffoldProps> = ({
  step,
  topLeft,
  hero,
  content,
  bottomBar,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme);
  if (hero) {
    return (
      <KeyboardAvoidingView
        behavior="padding"
        testID={`onboarding-screen-${step}`}
        style={styles.root}>
        <View style={[styles.hero, {paddingTop: insets.top + HERO_CHROME}]}>
          {hero}
        </View>
        <ScrollView
          style={styles.copy}
          contentContainerStyle={styles.copyContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}>
          {content}
        </ScrollView>
        {bottomBar ? (
          <View style={{paddingBottom: insets.bottom + theme.spacing.s}}>
            {bottomBar}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    );
  }
  return (
    <SafeAreaView
      testID={`onboarding-screen-${step}`}
      style={styles.root}
      edges={['top', 'bottom']}>
      {topLeft ? <View style={styles.topLeftSlot}>{topLeft}</View> : null}
      <ScrollView
        style={styles.copy}
        contentContainerStyle={styles.bodyTop}
        bounces={false}>
        {content}
      </ScrollView>
      {bottomBar ? <View style={styles.bottom}>{bottomBar}</View> : null}
    </SafeAreaView>
  );
};
