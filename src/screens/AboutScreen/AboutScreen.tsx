import React, {useContext, useMemo, useState} from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';

import DeviceInfo from 'react-native-device-info';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import Clipboard from '@react-native-clipboard/clipboard';
import {Text} from 'react-native-paper';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {BuildInfo} from 'llama.rn';

import {ChevronRightIcon, CopyIcon} from '../../assets/icons';
import phononNotices from '../../assets/licenses/phononThirdPartyNotices.json';
import upstreamNotices from '../../assets/licenses/upstreamNotices.json';
import {Sheet} from '../../components';
import {Button} from '../../components/AsterButton';
import {BlinkingFamiliar} from '../../components/FamiliarPortrait';
import {LegalSheet, type LegalDocument} from '../../components/LegalSheet';
import {PageTitle} from '../../components/PageTitle';
import brand from '../../config/brand.json';
import {CONTACT_EMAIL, FACEBOOK_PAGE, FACEBOOK_URL} from '../../config/urls';
import {useTheme} from '../../hooks';
import {uiStore} from '../../store';
import {L10nContext} from '../../utils';
import {ROUTES} from '../../utils/navigationConstants';

import {createStyles} from './styles';
import {reflowNotice} from './reflowNotice';

export const AboutScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<any>>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme, insets);
  const l10n = useContext(L10nContext);
  const copy = l10n.about;
  const [showNotices, setShowNotices] = useState(false);
  const [legal, setLegal] = useState<LegalDocument | null>(null);
  const noticeSections = useMemo(() => phononNotices.map(reflowNotice), []);
  const version = `${DeviceInfo.getVersion()} (${DeviceInfo.getBuildNumber()})`;

  const copyVersion = () => {
    Clipboard.setString(`Version ${version}`);
    Alert.alert(copy.versionCopiedTitle, copy.versionCopiedDescription);
  };

  const contacts = [
    {
      id: 'email',
      label: copy.email,
      value: CONTACT_EMAIL,
      url: `mailto:${CONTACT_EMAIL}`,
    },
    {
      id: 'facebook',
      label: copy.facebook,
      value: FACEBOOK_PAGE,
      url: FACEBOOK_URL,
    },
  ];
  const documents = [
    {
      id: 'privacy',
      label: copy.privacyPolicy,
      open: () => setLegal('privacy'),
    },
    {id: 'terms', label: copy.termsOfService, open: () => setLegal('terms')},
    {
      id: 'notices',
      label: copy.thirdPartyNotices,
      open: () => setShowNotices(true),
    },
  ];

  // Copying still gets someone there on a phone with no mail app or browser.
  const reach = (url: string, value: string) =>
    Linking.openURL(url).catch(() => {
      Clipboard.setString(value);
      Alert.alert(copy.addressCopied, value);
    });

  const row = (
    id: string,
    label: string,
    onPress: () => void,
    role: 'link' | 'button',
    value?: string,
  ) => (
    <Pressable
      key={id}
      testID={`about-${id}`}
      accessibilityRole={role}
      accessibilityLabel={value ? `${label}: ${value}` : label}
      onPress={onPress}
      style={({pressed}) => [styles.row, pressed && styles.rowPressed]}>
      <View style={styles.rowWords}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      </View>
      <ChevronRightIcon stroke={theme.colors.onSurfaceVariant} />
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <PageTitle
          title={copy.screenTitle}
          back={{
            label: l10n.screenTitles.settings,
            onPress: () => navigation.navigate(ROUTES.SETTINGS),
          }}
        />

        <View style={styles.panel}>
          <View style={styles.portrait}>
            <BlinkingFamiliar familiar="vesper" label="Vesper" />
          </View>
          <Text style={styles.name}>{brand.name}</Text>
          <Text style={styles.body}>{copy.description}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.version}
            onPress={copyVersion}>
            <Text style={styles.versionText}>v{version}</Text>
            <CopyIcon
              width={16}
              height={16}
              stroke={theme.colors.onSurfaceVariant}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.panel}>
          <Text style={styles.heading}>{copy.connect}</Text>
          <Text style={styles.body}>{copy.connectDescription}</Text>
          <View style={styles.rows}>
            {contacts.map(item =>
              row(
                item.id,
                item.label,
                () => reach(item.url, item.value),
                'link',
                item.value,
              ),
            )}
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.heading}>{copy.tour}</Text>
          <Text style={styles.body}>{copy.tourDescription}</Text>
          <Button
            mode="outlined"
            onPress={() => uiStore.openStory()}
            style={styles.storyButton}>
            {copy.showIntroButton}
          </Button>
        </View>

        <View style={styles.panel}>
          <Text style={styles.heading}>{copy.promises}</Text>
          <Text style={styles.body}>{copy.ownership}</Text>
          <View style={styles.rows}>
            {documents.map(item =>
              row(item.id, item.label, item.open, 'button'),
            )}
          </View>
          <Text style={styles.engine}>
            {copy.engine} {BuildInfo.number} ({BuildInfo.commit.substring(0, 7)}
            )
          </Text>
        </View>
      </ScrollView>

      <LegalSheet document={legal} onClose={() => setLegal(null)} />

      <Sheet
        title={copy.thirdPartyNotices}
        isVisible={showNotices}
        displayFullHeight
        onClose={() => setShowNotices(false)}>
        <Sheet.ScrollView
          contentContainerStyle={styles.noticesContent}
          testID="about-notices-sheet">
          {upstreamNotices.map(notice => (
            <Text key={notice} selectable style={styles.noticesText}>
              {notice}
            </Text>
          ))}
          <Text style={styles.noticesCredit}>{copy.phononNoticesCredit}</Text>
          {noticeSections.map((section, i) => (
            <Text key={i} selectable style={styles.noticesText}>
              {section}
            </Text>
          ))}
        </Sheet.ScrollView>
      </Sheet>
    </SafeAreaView>
  );
};
