import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';

import {vesperHeroFrames} from '../../../assets/onboarding/vesper';
import {FamiliarPortrait} from '../../../components/FamiliarPortrait';
import type {FamiliarForm} from '../../../utils/familiars';

/** Vesper, alive on the wine backdrop that blends into the panel around her. */
export const VesperHero: React.FC<{form: FamiliarForm}> = ({form}) => {
  const [size, setSize] = useState({width: 300, height: 300});
  // The artwork is square. Span the panel so no edge shows, and let the bottom
  // run off; on wide screens stop before the crop reaches her face.
  const side = Math.max(size.height, Math.min(size.width, size.height * 1.4));
  return (
    <View
      style={styles.stage}
      onLayout={({nativeEvent: {layout}}) =>
        setSize({width: layout.width, height: layout.height})
      }>
      <View style={{width: side, height: side}}>
        <FamiliarPortrait
          familiar="vesper"
          form={form}
          name="Vesper"
          size={side}
          shape="fill"
          frames={vesperHeroFrames[form]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    overflow: 'hidden',
  },
});
