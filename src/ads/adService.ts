import { useSyncExternalStore } from 'react';

/** What the game needs from a rewarded-ad provider. AdMob would implement this. */
export interface AdService {
  isRewardedReady(): boolean;
  /** Resolves true when the player earned the reward. */
  showRewarded(): Promise<boolean>;
  subscribe(listener: () => void): () => void;
}

/**
 * Placeholder until a real ad SDK is set up. An ad counts as loaded only in
 * development builds (toggle it in Settings), so a release build never hands
 * out free revives: its ad buttons stay hidden.
 */
function createStubAdService() {
  let ready = __DEV__;
  const listeners = new Set<() => void>();
  return {
    isRewardedReady: () => ready,
    showRewarded: async () => {
      if (!ready) return false;
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return true;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setReady(next: boolean) {
      ready = next;
      listeners.forEach((listener) => listener());
    },
  };
}

export const stubAds = createStubAdService();
export const ads: AdService = stubAds;

/** Re-renders when an ad finishes loading or is used up. */
export const useAdReady = () => useSyncExternalStore(ads.subscribe, ads.isRewardedReady, ads.isRewardedReady);
