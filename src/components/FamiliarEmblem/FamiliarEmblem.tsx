import React from 'react';

import Argus from '../../assets/familiars/emblems/argus.svg';
import Cinder from '../../assets/familiars/emblems/cinder.svg';
import Lyra from '../../assets/familiars/emblems/lyra.svg';
import Mirren from '../../assets/familiars/emblems/mirren.svg';
import Orison from '../../assets/familiars/emblems/orison.svg';
import Vesper from '../../assets/familiars/emblems/vesper.svg';
import type {OnboardingPalKey} from '../../store/onboarding/onboardingPals';
import {
  FAMILIAR_DEFINITIONS,
  FAMILIAR_KEYS,
  type FamiliarKey,
} from '../../utils/familiars';

const EMBLEMS = {
  vesper: Vesper,
  cinder: Cinder,
  orison: Orison,
  mirren: Mirren,
  lyra: Lyra,
  argus: Argus,
};

type FamiliarEmblemProps = {size?: number} & (
  | {familiar: FamiliarKey; kind?: undefined}
  | {kind: OnboardingPalKey; familiar?: undefined}
);

/** A familiar's small pale-red mark on black. Decorative beside its name. */
export const FamiliarEmblem: React.FC<FamiliarEmblemProps> = ({
  familiar,
  kind,
  size = 24,
}) => {
  const key =
    familiar ?? FAMILIAR_KEYS.find(name => FAMILIAR_DEFINITIONS[name] === kind);
  const Emblem = EMBLEMS[key ?? 'vesper'];
  return <Emblem width={size} height={size} />;
};
