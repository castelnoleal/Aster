import React, {useContext, useEffect, useRef, useState} from 'react';
import {Alert, Image, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react-lite';
import {useNavigation} from '@react-navigation/native';
import {IconButton, Text} from 'react-native-paper';

import {Button} from '../../../../components/AsterButton';
import {AsterIcon} from '../../../../components/AsterIcon';
import {FamiliarEmblem} from '../../../../components/FamiliarEmblem';
import {
  FamiliarPortrait,
  type FamiliarReaction,
} from '../../../../components/FamiliarPortrait';
import {Arrive} from '../../../../components/Motion';
import {useTheme} from '../../../../hooks';
import {t} from '../../../../locales';
import {
  chatSessionStore,
  modelStore,
  palStore,
  type Pal,
} from '../../../../store';
import {L10nContext} from '../../../../utils';
import {activatePalWithModel} from '../../../../utils/activatePal';
import {getContrastColor} from '../../../../utils/colorUtils';
import {exportPal} from '../../../../utils/exportUtils';
import {familiarKeyFor} from '../../../../utils/familiars';
import {getFullThumbnailUri} from '../../../../utils/imageUtils';

/** One familiar: its portrait, what it is, and the ways to call on it. */
export const FamiliarTile: React.FC<{pal: Pal; onEdit: () => void}> = observer(
  ({pal, onEdit}) => {
    const {colors, typography, fonts} = useTheme();
    const l10n = useContext(L10nContext);
    const navigation = useNavigation();
    const copy = l10n.familiars;
    const key = familiarKeyFor(pal);
    const [width, setWidth] = useState(300);
    const [reaction, setReaction] = useState<{
      kind: FamiliarReaction;
      at: number;
    } | null>(null);
    const quiet = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(quiet.current), []);
    const speak = (kind: FamiliarReaction) => {
      setReaction({kind, at: Date.now()});
      clearTimeout(quiet.current);
      quiet.current = setTimeout(() => setReaction(null), 2600);
    };
    const picture = pal.thumbnail_url
      ? getFullThumbnailUri(pal.thumbnail_url)
      : undefined;
    const serif = {
      fontFamily: typography.headlineH1.fontFamily,
      color: colors.onSurface,
    };
    const tint = pal.color?.[0] ?? colors.accent.wine;
    const needsModel =
      !!pal.defaultModel && !modelStore.isModelAvailable(pal.defaultModel.id);

    const openChat = async () => {
      try {
        await activatePalWithModel(pal, navigation as any);
      } catch (error) {
        console.error('Could not open the chat:', error);
        Alert.alert(l10n.common.error, copy.openError);
      }
    };
    const share = async () => {
      try {
        await exportPal(pal.id);
      } catch (error) {
        console.error('Could not share the familiar:', error);
        Alert.alert(l10n.common.error, copy.shareError);
      }
    };
    const dismiss = () =>
      Alert.alert(
        l10n.palsScreen.deletePal,
        t(l10n.palsScreen.deletePalConfirmation, {palName: pal.name}),
        [
          {text: l10n.common.cancel, style: 'cancel'},
          {
            text: l10n.common.delete,
            style: 'destructive',
            onPress: () => palStore.deletePal(pal.id),
          },
        ],
      );

    return (
      <View
        testID={`local-pal-card-${pal.id}`}
        style={[
          styles.tile,
          {backgroundColor: colors.surface, borderColor: colors.outline},
        ]}>
        <View
          onLayout={event => setWidth(event.nativeEvent.layout.width)}
          style={[
            styles.art,
            {backgroundColor: key ? colors.accent.wine : tint},
          ]}>
          {picture ? (
            <Image source={{uri: picture}} style={styles.picture} />
          ) : key ? (
            <FamiliarPortrait
              familiar={key}
              form={chatSessionStore.formFor(pal.id)}
              name={pal.name}
              shape="fill"
              size={width}
              hint={l10n.familiarForms.touch}
              onReact={speak}
            />
          ) : (
            <Text
              style={[
                styles.initial,
                serif,
                {color: key ? colors.accent.onWine : getContrastColor(tint)},
              ]}>
              {pal.name?.[0]?.toUpperCase()}
            </Text>
          )}
          {key && reaction ? (
            <Arrive
              key={reaction.at}
              pointerEvents="none"
              style={[styles.speech, {backgroundColor: colors.surface}]}>
              <Text style={styles.speechText}>
                {l10n.familiarLines[key][reaction.kind]}
              </Text>
            </Arrive>
          ) : null}
          {key ? (
            <View pointerEvents="none" style={styles.emblem}>
              <FamiliarEmblem familiar={key} size={34} />
            </View>
          ) : null}
        </View>
        <View style={styles.words}>
          <Text style={{color: colors.onSurfaceVariant}} variant="bodySmall">
            {key ? copy.species[key] : copy.yours}
          </Text>
          <Text style={[styles.name, serif]}>{pal.name}</Text>
          {pal.description ? (
            <Text
              style={[
                fonts.bodyMedium,
                styles.description,
                {color: colors.onSurface},
              ]}>
              {pal.description}
            </Text>
          ) : null}
          {needsModel ? (
            <Text variant="bodySmall" style={{color: colors.error}}>
              {l10n.components.modelNotAvailable.modelNotDownloadedShort}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button
            mode="outlined"
            testID={`familiar-chat-${pal.id}`}
            onPress={openChat}>
            {pal.id === chatSessionStore.activePalId
              ? copy.openChat
              : copy.chooseFamiliar}
          </Button>
          <Button
            mode="text"
            textColor={colors.onSurface}
            testID={`familiar-edit-${pal.id}`}
            onPress={onEdit}>
            {copy.edit}
          </Button>
          <View style={styles.spacer} />
          <IconButton
            testID={`familiar-share-${pal.id}`}
            accessibilityLabel={`${l10n.common.export}: ${pal.name}`}
            size={18}
            style={styles.icon}
            icon={() => (
              <AsterIcon
                name="share"
                size={18}
                color={colors.onSurfaceVariant}
              />
            )}
            onPress={share}
          />
          <IconButton
            testID={`familiar-delete-${pal.id}`}
            accessibilityLabel={`${l10n.common.delete}: ${pal.name}`}
            size={18}
            style={styles.icon}
            icon={() => (
              <AsterIcon
                name="trash"
                size={18}
                color={colors.onSurfaceVariant}
              />
            )}
            onPress={dismiss}
          />
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  tile: {borderWidth: 1, borderRadius: 16, padding: 20, gap: 14},
  art: {
    aspectRatio: 1,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  picture: {width: '100%', height: '100%'},
  initial: {fontSize: 72, lineHeight: 90},
  speech: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  speechText: {fontSize: 14, lineHeight: 20, textAlign: 'center'},
  emblem: {position: 'absolute', top: 8, left: 8},
  words: {gap: 5},
  name: {fontSize: 24, lineHeight: 31, letterSpacing: -0.6},
  description: {lineHeight: 22},
  actions: {flexDirection: 'row', alignItems: 'center', gap: 8},
  spacer: {flex: 1},
  icon: {margin: 0},
});
