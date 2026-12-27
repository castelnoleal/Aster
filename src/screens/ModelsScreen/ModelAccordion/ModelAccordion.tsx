import React from 'react';
import {List} from 'react-native-paper';
import {observer} from 'mobx-react-lite';

import {useTheme} from '../../../hooks';

import {createStyles} from './styles';

interface ModelAccordionProps {
  group: any;
  expanded: boolean;
  onPress: () => void;
  children: React.ReactNode;
  description?: string;
}

export const ModelAccordion: React.FC<ModelAccordionProps> = observer(
  ({group, expanded, onPress, children, description}) => {
    const theme = useTheme();
    const styles = createStyles(theme);

    return (
      <List.Accordion
        testID={`model-accordion-${group.type}`}
        title={group.type}
        titleStyle={styles.accordionTitle}
        description={description}
        descriptionStyle={styles.accordionDescription}
        expanded={expanded}
        onPress={onPress}
        style={styles.accordion}>
        {children}
      </List.Accordion>
    );
  },
);
