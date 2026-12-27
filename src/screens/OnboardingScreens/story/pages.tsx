import React, {useContext} from 'react';

import {t} from '../../../locales';
import {uiStore} from '../../../store';
import {L10nContext} from '../../../utils';
import {HighlightText} from '../components/HighlightText';
import {ItalicAccentTitle} from '../components/ItalicAccentTitle';
import {MasterNameField} from '../components/MasterNameField';
import {OnboardingContent} from '../components/OnboardingContent';
import {FamiliarGallery} from '../illustrations/FamiliarGallery';
import {VesperHero} from '../illustrations/VesperHero';

export type StoryStep = 1 | 2 | 3 | 4;

export const STORY_STEPS: StoryStep[] = [1, 2, 3, 4];

const HEROES: Record<StoryStep, React.ReactNode> = {
  1: <VesperHero form="light" />,
  2: <FamiliarGallery />,
  3: <VesperHero form="moderate" />,
  4: <VesperHero form="full" />,
};

/**
 * Aster's four story pages, spoken to the user by name once they give one.
 * First run and every later visit read the same pages.
 */
export const useStoryPage = (step: StoryStep, returning = false) => {
  const copy = useContext(L10nContext).onboarding;
  const page = copy[`screen${step}`];
  const name = uiStore.masterName;
  const eyebrow = name
    ? t(returning ? page.eyebrowReturning : page.eyebrowNamed, {name})
    : page.eyebrow;
  return {
    copy,
    cta: page.cta,
    hero: HEROES[step],
    content: (
      <>
        <OnboardingContent
          eyebrow={eyebrow}
          title={
            <ItalicAccentTitle title={page.title} accent={page.titleAccent} />
          }
          body={
            <HighlightText
              body={page.body}
              phrases={page.highlight ? [page.highlight] : []}
            />
          }
        />
        {step === 2 ? <MasterNameField /> : null}
      </>
    ),
  };
};
