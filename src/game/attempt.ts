/**
 * What a try at a level costs. Starting one only marks it as held; the heart goes
 * when the try is failed (time up, leaving, or the app being killed, which is
 * settled at the next launch). Winning costs nothing.
 */
import { addHeart, HeartsState, loseHeart, syncHearts } from './hearts';

/** `held` is false when there was no heart to risk. */
export function startAttempt(state: HeartsState, now: number): { hearts: HeartsState; held: boolean } {
  const synced = syncHearts(state, now);
  const held = synced.hearts > 0;
  return { hearts: { ...synced, held }, held };
}

export function winAttempt(state: HeartsState, now: number): HeartsState {
  return { ...syncHearts(state, now), held: false };
}

/** Takes the heart, once: failing a try that is no longer held changes nothing. */
export function failAttempt(state: HeartsState, now: number): HeartsState {
  const synced = syncHearts(state, now);
  return synced.held ? { ...loseHeart(synced, now), held: false } : synced;
}

/** A failed try goes on (revive): its heart comes back and is at risk again. */
export function reviveAttempt(state: HeartsState, now: number): HeartsState {
  return { ...addHeart(state, now), held: true };
}
