import type {ImageSourcePropType} from 'react-native';

import type {FamiliarForm, FamiliarKey} from '../../utils/familiars';

// Rendered from the approved Aster Chat portraits: the same rig that moves the
// eyes, lids and mouth there is baked into still frames here, so the artwork is
// unchanged and no per-pixel work happens on the phone.
export type PortraitFrame =
  | 'idle'
  | 'half'
  | 'closed'
  | 'left'
  | 'right'
  | 'smile'
  | 'concerned';

export const familiarFrames: Record<
  FamiliarKey,
  Record<FamiliarForm, Record<PortraitFrame, ImageSourcePropType>>
> = {
  vesper: {
    light: {
      idle: require('./vesper_light_idle.webp'),
      half: require('./vesper_light_half.webp'),
      closed: require('./vesper_light_closed.webp'),
      left: require('./vesper_light_left.webp'),
      right: require('./vesper_light_right.webp'),
      smile: require('./vesper_light_smile.webp'),
      concerned: require('./vesper_light_concerned.webp'),
    },
    moderate: {
      idle: require('./vesper_moderate_idle.webp'),
      half: require('./vesper_moderate_half.webp'),
      closed: require('./vesper_moderate_closed.webp'),
      left: require('./vesper_moderate_left.webp'),
      right: require('./vesper_moderate_right.webp'),
      smile: require('./vesper_moderate_smile.webp'),
      concerned: require('./vesper_moderate_concerned.webp'),
    },
    full: {
      idle: require('./vesper_full_idle.webp'),
      half: require('./vesper_full_half.webp'),
      closed: require('./vesper_full_closed.webp'),
      left: require('./vesper_full_left.webp'),
      right: require('./vesper_full_right.webp'),
      smile: require('./vesper_full_smile.webp'),
      concerned: require('./vesper_full_concerned.webp'),
    },
  },
  cinder: {
    light: {
      idle: require('./cinder_light_idle.webp'),
      half: require('./cinder_light_half.webp'),
      closed: require('./cinder_light_closed.webp'),
      left: require('./cinder_light_left.webp'),
      right: require('./cinder_light_right.webp'),
      smile: require('./cinder_light_smile.webp'),
      concerned: require('./cinder_light_concerned.webp'),
    },
    moderate: {
      idle: require('./cinder_moderate_idle.webp'),
      half: require('./cinder_moderate_half.webp'),
      closed: require('./cinder_moderate_closed.webp'),
      left: require('./cinder_moderate_left.webp'),
      right: require('./cinder_moderate_right.webp'),
      smile: require('./cinder_moderate_smile.webp'),
      concerned: require('./cinder_moderate_concerned.webp'),
    },
    full: {
      idle: require('./cinder_full_idle.webp'),
      half: require('./cinder_full_half.webp'),
      closed: require('./cinder_full_closed.webp'),
      left: require('./cinder_full_left.webp'),
      right: require('./cinder_full_right.webp'),
      smile: require('./cinder_full_smile.webp'),
      concerned: require('./cinder_full_concerned.webp'),
    },
  },
  orison: {
    light: {
      idle: require('./orison_light_idle.webp'),
      half: require('./orison_light_half.webp'),
      closed: require('./orison_light_closed.webp'),
      left: require('./orison_light_left.webp'),
      right: require('./orison_light_right.webp'),
      smile: require('./orison_light_smile.webp'),
      concerned: require('./orison_light_concerned.webp'),
    },
    moderate: {
      idle: require('./orison_moderate_idle.webp'),
      half: require('./orison_moderate_half.webp'),
      closed: require('./orison_moderate_closed.webp'),
      left: require('./orison_moderate_left.webp'),
      right: require('./orison_moderate_right.webp'),
      smile: require('./orison_moderate_smile.webp'),
      concerned: require('./orison_moderate_concerned.webp'),
    },
    full: {
      idle: require('./orison_full_idle.webp'),
      half: require('./orison_full_half.webp'),
      closed: require('./orison_full_closed.webp'),
      left: require('./orison_full_left.webp'),
      right: require('./orison_full_right.webp'),
      smile: require('./orison_full_smile.webp'),
      concerned: require('./orison_full_concerned.webp'),
    },
  },
  mirren: {
    light: {
      idle: require('./mirren_light_idle.webp'),
      half: require('./mirren_light_half.webp'),
      closed: require('./mirren_light_closed.webp'),
      left: require('./mirren_light_left.webp'),
      right: require('./mirren_light_right.webp'),
      smile: require('./mirren_light_smile.webp'),
      concerned: require('./mirren_light_concerned.webp'),
    },
    moderate: {
      idle: require('./mirren_moderate_idle.webp'),
      half: require('./mirren_moderate_half.webp'),
      closed: require('./mirren_moderate_closed.webp'),
      left: require('./mirren_moderate_left.webp'),
      right: require('./mirren_moderate_right.webp'),
      smile: require('./mirren_moderate_smile.webp'),
      concerned: require('./mirren_moderate_concerned.webp'),
    },
    full: {
      idle: require('./mirren_full_idle.webp'),
      half: require('./mirren_full_half.webp'),
      closed: require('./mirren_full_closed.webp'),
      left: require('./mirren_full_left.webp'),
      right: require('./mirren_full_right.webp'),
      smile: require('./mirren_full_smile.webp'),
      concerned: require('./mirren_full_concerned.webp'),
    },
  },
  lyra: {
    light: {
      idle: require('./lyra_light_idle.webp'),
      half: require('./lyra_light_half.webp'),
      closed: require('./lyra_light_closed.webp'),
      left: require('./lyra_light_left.webp'),
      right: require('./lyra_light_right.webp'),
      smile: require('./lyra_light_smile.webp'),
      concerned: require('./lyra_light_concerned.webp'),
    },
    moderate: {
      idle: require('./lyra_moderate_idle.webp'),
      half: require('./lyra_moderate_half.webp'),
      closed: require('./lyra_moderate_closed.webp'),
      left: require('./lyra_moderate_left.webp'),
      right: require('./lyra_moderate_right.webp'),
      smile: require('./lyra_moderate_smile.webp'),
      concerned: require('./lyra_moderate_concerned.webp'),
    },
    full: {
      idle: require('./lyra_full_idle.webp'),
      half: require('./lyra_full_half.webp'),
      closed: require('./lyra_full_closed.webp'),
      left: require('./lyra_full_left.webp'),
      right: require('./lyra_full_right.webp'),
      smile: require('./lyra_full_smile.webp'),
      concerned: require('./lyra_full_concerned.webp'),
    },
  },
  argus: {
    light: {
      idle: require('./argus_light_idle.webp'),
      half: require('./argus_light_half.webp'),
      closed: require('./argus_light_closed.webp'),
      left: require('./argus_light_left.webp'),
      right: require('./argus_light_right.webp'),
      smile: require('./argus_light_smile.webp'),
      concerned: require('./argus_light_concerned.webp'),
    },
    moderate: {
      idle: require('./argus_moderate_idle.webp'),
      half: require('./argus_moderate_half.webp'),
      closed: require('./argus_moderate_closed.webp'),
      left: require('./argus_moderate_left.webp'),
      right: require('./argus_moderate_right.webp'),
      smile: require('./argus_moderate_smile.webp'),
      concerned: require('./argus_moderate_concerned.webp'),
    },
    full: {
      idle: require('./argus_full_idle.webp'),
      half: require('./argus_full_half.webp'),
      closed: require('./argus_full_closed.webp'),
      left: require('./argus_full_left.webp'),
      right: require('./argus_full_right.webp'),
      smile: require('./argus_full_smile.webp'),
      concerned: require('./argus_full_concerned.webp'),
    },
  },
};
