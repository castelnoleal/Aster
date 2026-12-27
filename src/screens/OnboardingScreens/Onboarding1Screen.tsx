import React from 'react';
import {observer} from 'mobx-react';

import {OnboardingBottomBar} from './components/OnboardingBottomBar';
import {OnboardingScaffold} from './components/OnboardingScaffold';
import {useStoryPage} from './story/pages';
import {useOnboardingHandlers} from './useOnboardingHandlers';

export const Onboarding1Screen: React.FC = observer(() => {
  const {next} = useOnboardingHandlers(1);
  const {copy, cta, hero, content} = useStoryPage(1);
  return (
    <OnboardingScaffold
      step={1}
      hero={hero}
      content={content}
      bottomBar={
        <OnboardingBottomBar
          primaryLabel={cta}
          onPrimary={next}
          showBack={false}
          backAccessibilityLabel={copy.back}
        />
      }
    />
  );
});
