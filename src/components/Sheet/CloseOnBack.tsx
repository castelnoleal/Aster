import {useEffect, useRef} from 'react';
import {BackHandler} from 'react-native';

/**
 * Makes Android's back button close the sheet instead of leaving the app.
 * The sheet mounts its content only while presented, so the newest open sheet
 * answers first.
 */
export const CloseOnBack = ({onBack}: {onBack: () => void}) => {
  const latest = useRef(onBack);
  latest.current = onBack;

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        latest.current();
        return true;
      },
    );
    return () => subscription.remove();
  }, []);

  return null;
};
