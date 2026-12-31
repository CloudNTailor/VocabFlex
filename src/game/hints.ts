/** Free hints in each try at a level. */
export const HINTS_PER_ATTEMPT = 1;
/** Further hints, each for watching an ad, in each try. Lower it to cap them. */
export const REWARDED_HINTS_PER_ATTEMPT: number = Infinity;

/** What the hint button gives next: a free hint, one for an ad, or nothing. */
export type HintOffer = 'free' | 'ad' | 'off';

export function hintOffer({ used, openWords, adReady, rewardedLimit = REWARDED_HINTS_PER_ATTEMPT }: {
  /** Hints already given in this try. */
  used: number;
  /** Words neither found nor hinted. */
  openWords: number;
  adReady: boolean;
  rewardedLimit?: number;
}): HintOffer {
  if (openWords <= 0) return 'off';
  if (used < HINTS_PER_ATTEMPT) return 'free';
  return adReady && used < HINTS_PER_ATTEMPT + rewardedLimit ? 'ad' : 'off';
}

/** The word to point out next: one that is neither found nor already hinted. */
export function pickHint(wordCount: number, found: number[], hinted: number[], random: () => number = Math.random): number | null {
  const open = Array.from({ length: wordCount }, (_, i) => i).filter((i) => !found.includes(i) && !hinted.includes(i));
  return open.length ? open[Math.floor(random() * open.length)] : null;
}
