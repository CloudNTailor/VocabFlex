/** Free hints in each try at a level. */
export const HINTS_PER_ATTEMPT = 1;
/** Further hints, each for watching an ad, in each try. Lower it to cap them. */
export const REWARDED_HINTS_PER_ATTEMPT: number = Infinity;

/** What a hint costs in gems, once the free one is used. */
export const GEM_HINT_COST = 100;

/**
 * The options once the free hint is used: gems or a video. The prompt opens even
 * with neither available (it shows how far the gems are).
 */
export function hintChoices({ openWords, balance, adReady, videoUsed = 0, videoLimit = REWARDED_HINTS_PER_ATTEMPT }: {
  /** Words neither found nor hinted. */
  openWords: number;
  balance: number;
  adReady: boolean;
  /** Hints already given for a video in this try. */
  videoUsed?: number;
  videoLimit?: number;
}) {
  const any = openWords > 0;
  return { gems: any && balance >= GEM_HINT_COST, video: any && adReady && videoUsed < videoLimit };
}

/**
 * One opening of the hint prompt. Buying with gems works once: a second tap,
 * landing before the prompt has closed, takes nothing.
 */
export function createHintPurchase() {
  let bought = false;
  return {
    /** `spend` deducts and returns false if the balance is short. */
    buy({ openWords, spend, give }: { openWords: number; spend: (cost: number) => boolean; give: () => void }): boolean {
      if (bought || openWords <= 0 || !spend(GEM_HINT_COST)) return false;
      bought = true;
      give();
      return true;
    },
  };
}

/** What tapping the hint button does: give a free hint, open the prompt, or nothing. */
export type HintOffer = 'free' | 'choose' | 'off';

export function hintOffer({ used, openWords }: {
  /** Hints already given in this try. */
  used: number;
  /** Words neither found nor hinted. */
  openWords: number;
}): HintOffer {
  if (openWords <= 0) return 'off';
  return used < HINTS_PER_ATTEMPT ? 'free' : 'choose';
}

/** How the hint button looks: the gem meter and the badge on its corner. */
export function hintButtonLook({ offer, balance, adReady }: { offer: HintOffer; balance: number; adReady: boolean }) {
  const ready = offer !== 'off' && balance >= GEM_HINT_COST;
  return {
    /** 0 to 1 of the way to a gem hint. */
    fill: Math.min(1, balance / GEM_HINT_COST),
    ready,
    badge: offer === 'off' ? null : offer === 'free' ? ('free' as const) : ready ? ('gem' as const) : adReady ? ('ad' as const) : null,
  };
}

/** The word to point out next: one that is neither found nor already hinted. */
export function pickHint(wordCount: number, found: number[], hinted: number[], random: () => number = Math.random): number | null {
  const open = Array.from({ length: wordCount }, (_, i) => i).filter((i) => !found.includes(i) && !hinted.includes(i));
  return open.length ? open[Math.floor(random() * open.length)] : null;
}
