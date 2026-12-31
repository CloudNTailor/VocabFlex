import { describe, expect, it } from 'vitest';
import { addHeart, clockBehindMs, HEART_REGEN_MS as R, initialHearts, loseHeart, MAX_HEARTS, msToNextHeart, sanitizeHearts, syncHearts } from './hearts';

const T = 1_800_000_000_000;
const drain = (n: number, at = T) => Array.from({ length: n }).reduce<ReturnType<typeof initialHearts>>((s) => loseHeart(s, at), initialHearts(at));

describe('hearts', () => {
  it('starts full with no timer', () => {
    expect(initialHearts(T).hearts).toBe(MAX_HEARTS);
    expect(msToNextHeart(initialHearts(T), T)).toBeNull();
  });

  it('refills one heart per 20 minutes and stops at the maximum', () => {
    const empty = drain(5);
    expect(syncHearts(empty, T + R - 1).hearts).toBe(0);
    expect(syncHearts(empty, T + R).hearts).toBe(1);
    expect(syncHearts(empty, T + 3 * R + 5).hearts).toBe(3);
    expect(msToNextHeart(empty, T + 3 * R + 5)).toBe(R - 5);
    expect(syncHearts(empty, T + 99 * R)).toMatchObject({ hearts: MAX_HEARTS, anchor: null });
  });

  it('keeps refill progress when another heart is lost', () => {
    const state = loseHeart(drain(1), T + R / 2);
    expect(msToNextHeart(state, T + R / 2)).toBe(R / 2);
  });

  it('never goes below zero', () => {
    expect(drain(9).hearts).toBe(0);
  });

  it('adds a heart without disturbing the timer, and clears it when full', () => {
    expect(msToNextHeart(addHeart(drain(3), T + 100), T + 100)).toBe(R - 100);
    expect(addHeart(drain(1), T)).toMatchObject({ hearts: MAX_HEARTS, anchor: null });
  });

  it('grants nothing while the clock is behind the latest time seen', () => {
    // Play at T + 10 min, then set the clock back a day.
    const state = syncHearts(drain(5), T + R / 2);
    const back = T - 24 * 3600 * 1000;
    expect(syncHearts(state, back).hearts).toBe(0);
    expect(clockBehindMs(state, back)).toBe(T + R / 2 - back);
    // Going forward from there earns nothing until the old mark is passed.
    const later = syncHearts(syncHearts(state, back), back + 10 * R);
    expect(later.hearts).toBe(0);
    expect(syncHearts(later, T + R).hearts).toBe(1);
  });

  it('does not pay twice for the same period after a clock round trip', () => {
    let state = syncHearts(drain(5), T + R);
    expect(state.hearts).toBe(1);
    state = syncHearts(state, T);
    state = syncHearts(state, T + R);
    expect(state.hearts).toBe(1);
  });

  it('restores saved state and survives garbage', () => {
    expect(sanitizeHearts(JSON.parse(JSON.stringify(drain(5))), T + R).hearts).toBe(1);
    expect(sanitizeHearts(null, T)).toEqual(initialHearts(T));
    expect(sanitizeHearts({ hearts: 'x' }, T).hearts).toBe(MAX_HEARTS);
    expect(sanitizeHearts({ hearts: 99, anchor: null, maxSeen: T }, T).hearts).toBe(MAX_HEARTS);
  });
});
