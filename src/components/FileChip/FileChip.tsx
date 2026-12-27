import React, {useContext, useEffect, useRef} from 'react';
import {Animated, Pressable, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';
import {useReducedMotion} from 'react-native-reanimated';

import {useTheme} from '../../hooks/useTheme';
import {t} from '../../locales';
import {L10nContext} from '../../utils';
import {
  wordCount,
  type ChatFile,
  type ComposerFile,
} from '../../utils/chatFiles';
import {AsterIcon} from '../AsterIcon';
import {Arrive} from '../Motion';

const useDetail = () => {
  const copy = useContext(L10nContext).files;
  return (file: ChatFile) =>
    [
      file.kind,
      file.pages === 1
        ? copy.page
        : file.pages
          ? t(copy.pages, {count: String(file.pages)})
          : '',
      wordCount(file.text) === 1
        ? copy.word
        : t(copy.words, {count: wordCount(file.text).toLocaleString()}),
      file.cut ? copy.cut : '',
    ]
      .filter(Boolean)
      .join(' · ');
};

const ReadingLine: React.FC<{color: string}> = ({color}) => {
  const still = useReducedMotion();
  const travel = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      return;
    }
    const sweep = Animated.loop(
      Animated.timing(travel, {
        toValue: 1,
        duration: 1100,
        useNativeDriver: true,
      }),
    );
    sweep.start();
    return () => sweep.stop();
  }, [still, travel]);
  return (
    <Animated.View
      style={[
        styles.sweep,
        {
          backgroundColor: color,
          transform: [
            {
              translateX: travel.interpolate({
                inputRange: [0, 1],
                outputRange: [-90, 340],
              }),
            },
          ],
        },
      ]}
    />
  );
};

/** One file, being read or read. Tapping the cross lets it go. */
export const FileChip: React.FC<{
  file: ComposerFile;
  onRemove?: () => void;
}> = observer(({file, onRemove}) => {
  const {colors} = useTheme();
  const copy = useContext(L10nContext).files;
  const detail = useDetail();
  return (
    <Arrive
      y={6}
      testID={`file-${file.state}`}
      style={[
        styles.chip,
        {
          backgroundColor: colors.accent.field,
          borderColor: colors.outline,
        },
      ]}>
      <AsterIcon
        name="file"
        size={20}
        color={file.state === 'problem' ? colors.error : colors.secondary}
      />
      <View style={styles.words}>
        <Text numberOfLines={1} style={styles.name}>
          {file.name}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.detail,
            {
              color:
                file.state === 'problem'
                  ? colors.error
                  : colors.onSurfaceVariant,
            },
          ]}>
          {file.state === 'reading'
            ? copy.reading
            : file.state === 'problem'
              ? copy[file.problem]
              : detail(file.content)}
        </Text>
      </View>
      {onRemove ? (
        <Pressable
          testID="file-remove"
          accessibilityRole="button"
          accessibilityLabel={t(copy.remove, {name: file.name})}
          hitSlop={12}
          onPress={onRemove}>
          <AsterIcon name="close" size={16} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
      {file.state === 'reading' ? (
        <ReadingLine color={colors.accent.rose} />
      ) : null}
    </Arrive>
  );
});

/** The files that went with a message, inside its bubble. */
export const SentFiles: React.FC<{files: ChatFile[]; color: string}> = ({
  files,
  color,
}) => {
  const detail = useDetail();
  return (
    <View style={styles.sent} testID="sent-files">
      {files.map((file, index) => (
        <View key={`${index}-${file.name}`} style={styles.sentRow}>
          <AsterIcon name="file" size={18} color={color} />
          <View style={styles.sentWords}>
            <Text numberOfLines={1} style={[styles.name, {color}]}>
              {file.name}
            </Text>
            <Text style={[styles.detail, styles.faint, {color}]}>
              {detail(file)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  words: {flex: 1},
  name: {fontSize: 14, lineHeight: 20},
  detail: {fontSize: 12, lineHeight: 17},
  sweep: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 90,
    height: 2,
    borderRadius: 1,
  },
  sent: {gap: 8, marginBottom: 8},
  sentRow: {flexDirection: 'row', alignItems: 'center', gap: 9},
  sentWords: {flexShrink: 1},
  faint: {opacity: 0.75},
});
