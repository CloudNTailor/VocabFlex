import * as Haptics from 'expo-haptics';
import { playSound } from './sounds';
import type { Settings } from './storage';

/** Sound and vibration for game events; both are decoration, so failures are ignored. */
export function feedback(event: 'word' | 'win' | 'lose', { sound, haptics }: Settings): void {
  if (sound && event !== 'lose') playSound(event === 'word' ? 'wordFound' : 'boardFinished');
  if (!haptics) return;
  const buzz =
    event === 'word'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          event === 'win' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
        );
  buzz.catch(() => {});
}
