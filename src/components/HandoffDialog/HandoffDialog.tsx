import React, {useCallback, useContext, useRef, useState} from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {t} from '../../locales';
import {chatSessionStore, palStore, projectStore, uiStore} from '../../store';
import type {Pal} from '../../types/pal';
import {L10nContext} from '../../utils';
import {
  DEFAULT_FORM,
  familiarKeyFor,
  suggestSpecialist,
  type FamiliarKey,
} from '../../utils/familiars';
import type {MessageType} from '../../utils/types';
import {Dialog} from '../Dialog';
import {FamiliarPortrait} from '../FamiliarPortrait';

type Specialist = 'cinder' | 'lyra' | 'mirren' | 'orison';
type Answer = 'accept' | 'decline' | 'dismiss';
interface Offer {
  to: Specialist;
  from: string;
  project?: {id: string; name: string};
}

const displayName = (key: FamiliarKey) => key[0].toUpperCase() + key.slice(1);

/**
 * Asks before a chat changes hands. `beforeSend` resolves false only when the
 * user closes the question, which leaves their text in the composer.
 */
export const useHandoff = (activePal?: Pal) => {
  const [offer, setOffer] = useState<Offer | null>(null);
  const settle = useRef<((answer: Answer) => void) | null>(null);

  const answer = useCallback((value: Answer) => {
    setOffer(null);
    settle.current?.(value);
    settle.current = null;
  }, []);

  const beforeSend = useCallback(
    async (message: MessageType.PartialText): Promise<boolean> => {
      if (!activePal || !uiStore.handoffHints || message.imageUris?.length) {
        return true;
      }
      const to = suggestSpecialist(message.text, familiarKeyFor(activePal));
      if (!to) {
        return true;
      }
      // The keyboard is still open from typing and would cover the answers.
      Keyboard.dismiss();
      const project = projectStore.active;
      const choice = await new Promise<Answer>(resolve => {
        settle.current = resolve;
        setOffer({to: to as Specialist, from: activePal.name, project});
      });
      if (choice === 'accept') {
        const specialist = await palStore.ensureFamiliar(to);
        if (specialist) {
          await chatSessionStore.setActivePal(specialist.id);
          if (project) {
            await projectStore.setOwner(project.id, specialist.id);
          }
        }
      }
      return choice !== 'dismiss';
    },
    [activePal],
  );

  return {offer, answer, beforeSend};
};

export const HandoffDialog: React.FC<{
  offer: Offer | null;
  onAnswer: (answer: Answer) => void;
}> = observer(({offer, onAnswer}) => {
  const copy = useContext(L10nContext).handoff;
  if (!offer) {
    return null;
  }
  const values = {
    name: displayName(offer.to),
    from: offer.from,
    reason: copy.reasons[offer.to],
    project: offer.project?.name ?? '',
  };

  return (
    <Dialog
      visible
      testID="handoff-dialog"
      title={t(copy.title, values)}
      onDismiss={() => onAnswer('dismiss')}
      actions={[
        {
          label: t(copy.decline, values),
          testID: 'handoff-decline',
          onPress: () => onAnswer('decline'),
        },
        {
          label: t(copy.accept, values),
          testID: 'handoff-accept',
          mode: 'contained',
          onPress: () => onAnswer('accept'),
        },
      ]}>
      <View style={styles.body}>
        <FamiliarPortrait
          familiar={offer.to}
          form={DEFAULT_FORM}
          name={values.name}
          size={84}
        />
        <Text variant="bodyMedium" style={styles.text}>
          {t(offer.project ? copy.projectBody : copy.body, values)}
        </Text>
      </View>
    </Dialog>
  );
});

const styles = StyleSheet.create({
  body: {alignItems: 'center', gap: 14},
  text: {textAlign: 'center'},
});
