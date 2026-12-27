import React, {useContext, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text, TextInput} from 'react-native-paper';

import {useTheme} from '../../../hooks';
import {t} from '../../../locales';
import {uiStore} from '../../../store';
import {L10nContext} from '../../../utils';

/** What the familiars call the user. Kept on this phone only. */
export const MasterNameField: React.FC = observer(() => {
  const theme = useTheme();
  const copy = useContext(L10nContext).onboarding.name;
  const [draft, setDraft] = useState(uiStore.masterName);
  return (
    <View style={styles.root}>
      <TextInput
        testID="onboarding-name"
        mode="outlined"
        dense
        label={copy.label}
        value={draft}
        maxLength={30}
        autoCapitalize="words"
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        outlineStyle={styles.outline}
        onChangeText={text => {
          setDraft(text);
          uiStore.setMasterName(text);
        }}
      />
      <Text
        variant="bodySmall"
        style={[styles.note, {color: theme.colors.onSurfaceVariant}]}>
        {uiStore.masterName
          ? t(copy.known, {name: uiStore.masterName})
          : copy.hint}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {alignSelf: 'stretch', marginTop: 16, gap: 6},
  outline: {borderRadius: 14},
  note: {textAlign: 'center'},
});
