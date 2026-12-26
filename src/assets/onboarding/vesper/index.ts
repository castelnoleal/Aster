import type {ImageSourcePropType} from 'react-native';

import type {FamiliarForm} from '../../../utils/familiars';
import type {PortraitFrame} from '../../familiars';

/** Vesper's own portrait frames, enlarged for the full-width intro scenes. */
export const vesperHeroFrames: Record<
  FamiliarForm,
  Record<PortraitFrame, ImageSourcePropType>
> = {
  light: {
    idle: require('./light_idle.webp'),
    half: require('./light_half.webp'),
    closed: require('./light_closed.webp'),
    left: require('./light_left.webp'),
    right: require('./light_right.webp'),
    smile: require('./light_smile.webp'),
    concerned: require('./light_idle.webp'),
  },
  moderate: {
    idle: require('./moderate_idle.webp'),
    half: require('./moderate_half.webp'),
    closed: require('./moderate_closed.webp'),
    left: require('./moderate_left.webp'),
    right: require('./moderate_right.webp'),
    smile: require('./moderate_smile.webp'),
    concerned: require('./moderate_idle.webp'),
  },
  full: {
    idle: require('./full_idle.webp'),
    half: require('./full_half.webp'),
    closed: require('./full_closed.webp'),
    left: require('./full_left.webp'),
    right: require('./full_right.webp'),
    smile: require('./full_smile.webp'),
    concerned: require('./full_idle.webp'),
  },
};
