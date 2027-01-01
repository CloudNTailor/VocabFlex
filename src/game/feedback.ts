import * as Haptics from 'expo-haptics';
import { playSound } from './sounds';
import type { Settings } from './storage';

/** A bonus word: paid, only listed, or found before; `land` is its gems arriving. */
export function bonusFeedback(event: 'paid' | 'land' | 'unpaid' | 'duplicate', { sound, haptics }: Settings): void {
  if (sound) playSound(({ paid: 'gemRise', land: 'gemTink', unpaid: 'pop', duplicate: 'tock' } as const)[event]);
  if (!haptics) return;
  const tick = () => void Haptics.selectionAsync().catch(() => {});
  if (event === 'paid') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  else tick();
  if (event === 'duplicate') setTimeout(tick, 80);
}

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
