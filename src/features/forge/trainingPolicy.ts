export type TrainingSignals = {
  foreground: boolean;
  busy: boolean;
  battery: number;
  charging: boolean;
  availableBytes: number;
  thermal: number;
};
export function pauseReason(s: TrainingSignals): string | undefined {
  if (!s.foreground) return 'Training paused while Aster is in the background.';
  if (s.busy) return 'Training paused while a model is busy.';
  if (!Number.isFinite(s.battery) || s.battery < 0 || s.battery > 1)
    return 'Battery information is unavailable.';
  if (s.battery < 0.2 && !s.charging)
    return 'Battery is below 20%. Charge your phone to continue.';
  if (
    !Number.isFinite(s.availableBytes) ||
    s.availableBytes < 128 * 1024 * 1024
  )
    return 'Not enough available memory. Close other apps and try again.';
  // Older Android versions may not report thermal status. Keep the task
  // bounded and allow the user to manually pause if the phone feels warm.
  if (s.thermal >= 3)
    return 'Your phone is too warm. Let it cool before continuing.';
  return undefined;
}
