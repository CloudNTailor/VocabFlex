/**
 * The in-level timer: play time banked so far plus the stretch now running. Times
 * passed in come from a monotonic source, so changing the device clock does nothing.
 */
export function createPlayClock() {
  let banked = 0;
  let since: number | null = null;
  return {
    start(now: number) {
      since ??= now;
    },
    stop(now: number) {
      if (since !== null) banked += now - since;
      since = null;
    },
    elapsed: (now: number) => banked + (since === null ? 0 : now - since),
    /** Stops the clock at a given reading. */
    set(ms: number) {
      banked = ms;
      since = null;
    },
  };
}

/** Time only counts while the player can actually search the board. */
export function clockRuns(state: {
  boardReady: boolean;
  paused: boolean;
  lost: boolean;
  /** An explanation is on screen, or about to be. */
  tip: boolean;
  /** The hint prompt (with its ad) or the bonus list is over the board. */
  covered: boolean;
  finished: boolean;
}): boolean {
  return state.boardReady && !state.paused && !state.lost && !state.tip && !state.covered && !state.finished;
}
