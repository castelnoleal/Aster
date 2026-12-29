import {AppState} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import HardwareInfo from '../../specs/NativeHardwareInfo';
import {modelStore} from '../../store';

import type {TrainingSignals} from './trainingPolicy';
export {pauseReason} from './trainingPolicy';

export async function readTrainingSignals(): Promise<TrainingSignals> {
  const [power, availableBytes, thermal] = await Promise.all([
    DeviceInfo.getPowerState(),
    HardwareInfo.getAvailableMemory(),
    Promise.resolve()
      .then(() => HardwareInfo.getThermalStatus())
      .catch(() => -1),
  ]);
  return {
    foreground: AppState.currentState === 'active',
    busy: modelStore.isGenerationBusy,
    battery: typeof power.batteryLevel === 'number' ? power.batteryLevel : -1,
    charging:
      power.batteryState === 'charging' || power.batteryState === 'full',
    availableBytes,
    thermal,
  };
}
