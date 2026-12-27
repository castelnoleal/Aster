import React from 'react';
import {observer} from 'mobx-react';

import {OnboardingBottomBar} from './components/OnboardingBottomBar';
import {OnboardingScaffold} from './components/OnboardingScaffold';
import {useStoryPage} from './story/pages';
import {useOnboardingHandlers} from './useOnboardingHandlers';

export const Onboarding2Screen: React.FC = observer(() => {
  const {next, goBack} = useOnboardingHandlers(2);
  const {copy, cta, hero, content} = useStoryPage(2);
  return (
    <OnboardingScaffold
      step={2}
      hero={hero}
      content={content}
      bottomBar={
        <OnboardingBottomBar
          primaryLabel={cta}
          onPrimary={next}
          onBack={goBack}
          backAccessibilityLabel={copy.back}
        />
      }
    />
  );
});
