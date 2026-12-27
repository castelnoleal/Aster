import React from 'react';
import {View, StyleSheet} from 'react-native';
import Svg, {Circle} from 'react-native-svg';

import {SmartphoneMdIcon, SpeakerIcon} from '../../assets/icons';
import {useTheme} from '../../hooks';
import type {EngineId} from '../../services/tts';

import {createStyles} from './styles';

interface EngineLogoProps {
  engineId: EngineId;
  size?: number;
  progress?: number | null;
  ringColor?: string;
  /** Soft pulsing ambient ring behind the logo (ready / active state). */
  haloColor?: string;
}

/**
 * A voice engine's mark, optionally wrapped with
 * a download progress ring. Ring renders only when `progress` is a finite
 * value 0..1 — use null/undefined for static states.
 */
export const EngineLogo: React.FC<EngineLogoProps> = ({
  engineId,
  size = 56,
  progress,
  ringColor,
  haloColor,
}) => {
  const theme = useTheme();
  const styles = createStyles(theme);

  const ringStroke = 3;
  const ringPad = 4;
  const inner = size - ringPad * 2;
  const radius = size / 2 - ringStroke / 2;
  const circumference = 2 * Math.PI * radius;
  const ringProgress =
    progress == null || Number.isNaN(progress)
      ? null
      : Math.max(0, Math.min(1, progress));

  const glyph = {
    width: inner * 0.55,
    height: inner * 0.55,
    stroke: theme.colors.accent.rose,
    color: theme.colors.accent.rose,
  };

  return (
    <View style={{width: size, height: size}}>
      {haloColor ? (
        <View
          pointerEvents="none"
          style={[
            styles.engineLogoHalo,
            {
              width: size + 8,
              height: size + 8,
              borderRadius: (size + 8) / 2,
              backgroundColor: haloColor,
            },
          ]}
        />
      ) : null}
      <View style={styles.engineLogoCenter}>
        <View
          style={[
            styles.engineLogoSurface,
            {
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              backgroundColor: theme.colors.accent.wine,
            },
          ]}>
          {engineId === 'system' ? (
            <SmartphoneMdIcon {...glyph} />
          ) : (
            <SpeakerIcon {...glyph} />
          )}
        </View>
      </View>
      {ringProgress != null ? (
        <Svg
          width={size}
          height={size}
          style={StyleSheet.absoluteFill}
          pointerEvents="none">
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={ringColor ?? theme.colors.secondary}
            strokeOpacity={0.2}
            strokeWidth={ringStroke}
            fill="transparent"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={ringColor ?? theme.colors.secondary}
            strokeWidth={ringStroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - ringProgress)}
            fill="transparent"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
      ) : null}
    </View>
  );
};
