import React from 'react';
import {observer} from 'mobx-react';

import {OnboardingBottomBar} from '../components/OnboardingBottomBar';
import {OnboardingScaffold} from '../components/OnboardingScaffold';
import {useStoryPage} from '../story/pages';
import {useOnboardingHandlers} from '../useOnboardingHandlers';

export const Onboarding4Screen: React.FC = observer(() => {
  const {next, goBack} = useOnboardingHandlers(4);
  const {copy, cta, hero, content} = useStoryPage(4);
  return (
    <OnboardingScaffold
      step={4}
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
