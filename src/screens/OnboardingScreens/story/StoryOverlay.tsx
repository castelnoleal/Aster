import React, {useCallback, useEffect, useState} from 'react';
import {BackHandler, Keyboard, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {useTheme} from '../../../hooks';
import {uiStore} from '../../../store';
import {OnboardingBottomBar} from '../components/OnboardingBottomBar';
import {OnboardingScaffold} from '../components/OnboardingScaffold';
import {OnboardingTopChrome} from '../components/OnboardingTopChrome';

import {STORY_STEPS, useStoryPage, type StoryStep} from './pages';

/**
 * The introduction as something to come back to. It covers the app rather than
 * replacing it, so the open chat is still there underneath.
 */
export const StoryOverlay: React.FC = observer(() => {
  const theme = useTheme();
  const [step, setStep] = useState<StoryStep>(1);
  const page = useStoryPage(step, true);
  const last = step === STORY_STEPS.length;

  const close = useCallback(() => {
    Keyboard.dismiss();
    uiStore.closeStory();
  }, []);

  const back = useCallback(() => {
    if (step === 1) {
      close();
    } else {
      setStep((step - 1) as StoryStep);
    }
  }, [step, close]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        back();
        return true;
      },
    );
    return () => subscription.remove();
  }, [back]);

  return (
    <View
      testID="aster-story"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        {backgroundColor: theme.colors.background},
      ]}>
      <OnboardingScaffold
        key={step}
        step={step}
        hero={page.hero}
        content={
          <>
            {page.content}
            {last ? (
              <Text
                variant="bodySmall"
                style={[styles.again, {color: theme.colors.onSurfaceVariant}]}>
                {page.copy.story.again}
              </Text>
            ) : null}
          </>
        }
        bottomBar={
          <OnboardingBottomBar
            primaryLabel={last ? page.copy.story.finish : page.cta}
            onPrimary={last ? close : () => setStep((step + 1) as StoryStep)}
            showBack={step > 1}
            onBack={back}
            backAccessibilityLabel={page.copy.back}
          />
        }
      />
      <OnboardingTopChrome step={step} onSkip={close} />
    </View>
  );
});

const styles = StyleSheet.create({
  again: {textAlign: 'center', marginTop: 14},
});
