/**
 * Hearts and their refill timer, as pure functions of the wall clock.
 *
 * Clock tricks: the latest time ever seen is persisted, and time is never
 * allowed to run backwards from it, so setting the clock back grants nothing
 * until real time passes that mark again. Without a server this cannot detect
 * the clock being set forwards, app data being cleared, or saved data edited.
 */
export const MAX_HEARTS = 5;
export const HEART_REGEN_MS = 20 * 60 * 1000;

export interface HeartsState {
  /** Hearts as the player sees them: one goes only when a try is failed. */
  hearts: number;
  /** When the current refill period started, or null while full. */
  anchor: number | null;
  /** Latest wall-clock time ever observed. */
  maxSeen: number;
  /**
   * A try that can cost a heart is in progress. Saved, so that killing the app
   * mid-level counts as failing it; it does not change the count or the timer.
   */
  held: boolean;
}

export const initialHearts = (now: number): HeartsState => ({ hearts: MAX_HEARTS, anchor: null, maxSeen: now, held: false });

/** Applies any refills that are due. */
export function syncHearts(state: HeartsState, now: number): HeartsState {
  const maxSeen = Math.max(state.maxSeen, now);
  const { held } = state;
  if (state.hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, anchor: null, maxSeen, held };
  const anchor = state.anchor ?? maxSeen;
  const earned = Math.max(0, Math.floor((maxSeen - anchor) / HEART_REGEN_MS));
  const hearts = Math.min(MAX_HEARTS, state.hearts + earned);
  return { hearts, anchor: hearts >= MAX_HEARTS ? null : anchor + earned * HEART_REGEN_MS, maxSeen, held };
}

export function loseHeart(state: HeartsState, now: number): HeartsState {
  const synced = syncHearts(state, now);
  if (synced.hearts === 0) return synced;
  return { ...synced, hearts: synced.hearts - 1, anchor: synced.anchor ?? synced.maxSeen };
}

export function addHeart(state: HeartsState, now: number): HeartsState {
  const synced = syncHearts(state, now);
  const hearts = Math.min(MAX_HEARTS, synced.hearts + 1);
  return { ...synced, hearts, anchor: hearts >= MAX_HEARTS ? null : synced.anchor };
}

/** Milliseconds until the next heart, or null when full. */
export function msToNextHeart(state: HeartsState, now: number): number | null {
  const synced = syncHearts(state, now);
  if (synced.anchor === null) return null;
  return synced.anchor + HEART_REGEN_MS - synced.maxSeen;
}

/** How far the device clock is behind the latest time seen (0 when normal). */
export const clockBehindMs = (state: HeartsState, now: number) => Math.max(0, state.maxSeen - now);

/**
 * Restores saved state, falling back to full hearts if it is unusable. A try
 * still marked as held never finished, so it is failed now: the heart goes, and
 * its refill is counted from this launch.
 */
export function sanitizeHearts(raw: unknown, now: number): HeartsState {
  const r = raw as Partial<HeartsState> | null;
  const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!r || !finite(r.hearts) || !finite(r.maxSeen)) return initialHearts(now);
  const restored = syncHearts(
    {
      hearts: Math.max(0, Math.min(MAX_HEARTS, Math.floor(r.hearts))),
      // An anchor later than anything seen would delay refills forever.
      anchor: finite(r.anchor) ? Math.min(r.anchor, r.maxSeen) : null,
      maxSeen: r.maxSeen,
      held: false,
    },
    now,
  );
  return r.held === true ? loseHeart(restored, now) : restored;
}
