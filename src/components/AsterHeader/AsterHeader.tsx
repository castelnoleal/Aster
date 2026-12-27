import React, {useContext} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useTheme} from '../../hooks';
import {modelStore, uiStore} from '../../store';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';
import {fontStyles} from '../../utils/theme';
import {HeaderLeft} from '../HeaderLeft';
import {LiveMark} from '../Motion';
import {UpdateRibbon} from '../UpdateRibbon';
import {UsageStats} from '../UsageStats';

interface AsterHeaderProps {
  title: string;
  titleTestID?: string;
  /** Where the engine name leads. The model list unless the page has its own. */
  onEnginePress?: () => void;
}

/** The one header bar: menu, mark, page name, and which model is answering. */
export const AsterHeader: React.FC<AsterHeaderProps> = observer(
  ({title, titleTestID, onEnginePress}) => {
    const {colors} = useTheme();
    const l10n = useContext(L10nContext);
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavigationProp<any>>();
    const engine = modelStore.isContextLoading
      ? l10n.look.waking
      : (modelStore.activeModel?.name ?? l10n.look.noEngine);
    return (
      <View
        testID="header-view"
        style={{
          paddingTop: insets.top,
          backgroundColor: colors.background,
          borderBottomColor: colors.outline,
          borderBottomWidth: 1,
        }}>
        <View style={styles.bar}>
          <HeaderLeft />
          <LiveMark size={23} busy={modelStore.inferencing} />
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            testID={titleTestID}
            style={[
              fontStyles.semibold,
              styles.title,
              {color: colors.onBackground},
            ]}>
            {title}
          </Text>
          {uiStore.displayMemUsage && <UsageStats width={40} height={20} />}
          <Pressable
            testID="header-engine"
            accessibilityRole="button"
            accessibilityLabel={`${l10n.familiars.chooseModel}: ${engine}`}
            hitSlop={12}
            style={styles.engine}
            onPress={
              onEnginePress ?? (() => navigation.navigate(ROUTES.MODELS))
            }>
            <Text
              numberOfLines={1}
              style={[styles.engineName, {color: colors.onSurfaceVariant}]}>
              {engine}
            </Text>
          </Pressable>
        </View>
        <UpdateRibbon />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingRight: 14,
  },
  title: {flexShrink: 0, fontSize: 17, lineHeight: 24},
  engine: {flex: 1, alignItems: 'flex-end', marginLeft: 8},
  engineName: {fontSize: 13, lineHeight: 20},
});
