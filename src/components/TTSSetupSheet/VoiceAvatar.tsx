import React from 'react';
import Svg, {Defs, RadialGradient, Stop, Circle} from 'react-native-svg';

import type {EngineId, Voice} from '../../services/tts';

// Aster's reds, a shade apart for each kind of voice.
const ENGINE_STOPS: Record<EngineId, [string, string, string]> = {
  kitten: ['#FBE4E5', '#EFA9AD', '#A34B57'],
  kokoro: ['#F4C9C4', '#C9686F', '#6E1D2A'],
  supertonic: ['#EFA9AD', '#A8323F', '#46010A'],
  phonon: ['#F6DFE1', '#D98A90', '#6E3E47'],
  system: ['#E6D3D5', '#CEB4B7', '#715E61'],
};

const hash = (s: string): number => {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i); // eslint-disable-line no-bitwise
    h |= 0; // eslint-disable-line no-bitwise
  }
  return Math.abs(h);
};

interface VoiceAvatarProps {
  voice: Pick<Voice, 'id' | 'engine'>;
  size?: number;
}

/**
 * Deterministic soft gradient blob used as a voice's visual identity.
 * Engine → base palette, voice id → seed for focal-point offset so
 * voices inside the same engine still look distinct.
 */
export const VoiceAvatar: React.FC<VoiceAvatarProps> = ({voice, size = 40}) => {
  const [stopA, stopB, stopC] = ENGINE_STOPS[voice.engine];

  const seed = hash(voice.id);
  const cx = 30 + (seed % 40);
  const cy = 30 + ((seed >> 3) % 40); // eslint-disable-line no-bitwise
  const r = 70 + ((seed >> 6) % 20); // eslint-disable-line no-bitwise

  const gradId = `g-${voice.engine}-${voice.id}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient
          id={gradId}
          cx={cx}
          cy={cy}
          rx={r}
          ry={r}
          fx={cx}
          fy={cy}>
          <Stop offset="0%" stopColor={stopA} stopOpacity={1} />
          <Stop offset="55%" stopColor={stopB} stopOpacity={1} />
          <Stop offset="100%" stopColor={stopC} stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={50} fill={`url(#${gradId})`} />
    </Svg>
  );
};
