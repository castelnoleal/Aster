import React, {useContext} from 'react';
import {Alert, Image, Pressable, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react-lite';
import {useNavigation} from '@react-navigation/native';
import {IconButton, Text} from 'react-native-paper';

import {ShareIcon, TrashIcon} from '../../../../assets/icons';
import {Button} from '../../../../components/AsterButton';
import {FamiliarEmblem} from '../../../../components/FamiliarEmblem';
import {BlinkingFamiliar} from '../../../../components/FamiliarPortrait';
import {useTheme} from '../../../../hooks';
import {t} from '../../../../locales';
import {modelStore, palStore, type Pal} from '../../../../store';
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${copy.edit}: ${pal.name}`}
          onPress={onEdit}
          style={[
            styles.art,
            {backgroundColor: key ? colors.accent.wine : tint},
          ]}>
          {picture ? (
            <Image source={{uri: picture}} style={styles.picture} />
          ) : key ? (
            <BlinkingFamiliar familiar={key} label={pal.name} />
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
          {key ? (
            <View style={styles.emblem}>
              <FamiliarEmblem familiar={key} size={34} />
            </View>
          ) : null}
        </Pressable>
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
            mode="contained"
            testID={`familiar-chat-${pal.id}`}
            onPress={openChat}>
            {copy.openChat}
          </Button>
          <Button
            mode="outlined"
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
              <ShareIcon
                width={18}
                height={18}
                stroke={colors.onSurfaceVariant}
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
              <TrashIcon
                width={18}
                height={18}
                stroke={colors.onSurfaceVariant}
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
  tile: {borderWidth: 1, borderRadius: 16, padding: 18, gap: 14},
  art: {
    aspectRatio: 1,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  picture: {width: '100%', height: '100%'},
  initial: {fontSize: 72, lineHeight: 90},
  emblem: {position: 'absolute', top: 8, left: 8},
  words: {gap: 5},
  name: {fontSize: 24, lineHeight: 31, letterSpacing: -0.4},
  description: {lineHeight: 22},
  actions: {flexDirection: 'row', alignItems: 'center', gap: 8},
  spacer: {flex: 1},
  icon: {margin: 0},
});
