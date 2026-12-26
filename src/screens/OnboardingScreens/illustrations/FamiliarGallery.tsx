import React from 'react';
import {StyleSheet, View} from 'react-native';

import {FamiliarPortrait} from '../../../components/FamiliarPortrait';
import type {FamiliarKey} from '../../../utils/familiars';

const ROWS: FamiliarKey[][] = [
  ['cinder', 'vesper', 'orison'],
  ['mirren', 'argus', 'lyra'],
];

/** All six familiars, with Vesper in the lead. Each answers to a tap. */
export const FamiliarGallery: React.FC = () => (
  <View style={styles.root}>
    {ROWS.map(row => (
      <View key={row[0]} style={styles.row}>
        {row.map(key => (
          <View key={key} style={styles.tile}>
            <FamiliarPortrait
              familiar={key}
              form="light"
              name={key[0].toUpperCase() + key.slice(1)}
              size={130}
              shape="fill"
            />
          </View>
        ))}
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  root: {flex: 1, alignSelf: 'stretch', paddingHorizontal: 12, gap: 8},
  row: {flex: 1, flexDirection: 'row', gap: 8},
  tile: {flex: 1, borderRadius: 14, overflow: 'hidden'},
});
