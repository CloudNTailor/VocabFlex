import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
  },
}));

import { watchForReward } from '../ads/reward';
import { failAttempt, reviveAttempt, startAttempt, winAttempt } from './attempt';
import { HEART_REGEN_MS as R, HeartsState, initialHearts, MAX_HEARTS, msToNextHeart, syncHearts } from './hearts';
import { HINTS_PER_ATTEMPT, hintButtonLook, hintChoices, hintOffer, pickHint, REWARDED_HINTS_PER_ATTEMPT } from './hints';
import { costsHeart, levelSpec } from './levels';
import { clockRuns, createPlayClock } from './playClock';
import { loadState, STORAGE_KEYS, write } from './storage';

const T = 1_800_000_000_000;
const withHearts = (hearts: number, anchor: number | null = T): HeartsState => ({ hearts, anchor: hearts === MAX_HEARTS ? null : anchor, maxSeen: T, held: false });
const relaunch = async (state: HeartsState, at: number) => {
  await write(STORAGE_KEYS.hearts, state);
  return (await loadState(at)).hearts;
};

describe('attempts', () => {
  beforeEach(() => store.clear());

  it('does not change the count or start a refill while a try is played or won', () => {
    const start = startAttempt(initialHearts(T), T);
    expect(start).toMatchObject({ held: true, hearts: { hearts: 5, anchor: null, held: true } });
    expect(msToNextHeart(start.hearts, T + 60_000)).toBeNull();
    expect(winAttempt(start.hearts, T + 60_000)).toMatchObject({ hearts: 5, anchor: null, held: false });
  });

  it('lets one heart win level after level', () => {
    let state = withHearts(1);
    for (let i = 0; i < 4; i++) {
      const next = startAttempt(state, T);
      expect(next).toMatchObject({ held: true, hearts: { hearts: 1 } });
      state = winAttempt(next.hearts, T);
      expect(state.hearts).toBe(1);
    }
  });

  it('takes one heart at the moment of failure, and starts the refill then', () => {
    const { hearts } = startAttempt(initialHearts(T), T);
    const failed = failAttempt(hearts, T + 90_000);
    expect(failed).toMatchObject({ hearts: 4, held: false, anchor: T + 90_000 });
    expect(msToNextHeart(failed, T + 90_000)).toBe(R);
    // Leaving the lose sheet afterwards takes nothing more.
    expect(failAttempt(failed, T + 90_000).hearts).toBe(4);
  });

  it('leaves a refill already under way alone while a try is held', () => {
    const { hearts } = startAttempt(withHearts(2, T - R / 2), T);
    expect(msToNextHeart(hearts, T)).toBe(R / 2);
    expect(syncHearts(hearts, T + R / 2)).toMatchObject({ hearts: 3, held: true });
    expect(msToNextHeart(failAttempt(hearts, T + 1_000), T + 1_000)).toBe(R / 2 - 1_000);
  });

  it('costs exactly one heart when the app is killed mid-level, seen at relaunch', async () => {
    const { hearts } = startAttempt(initialHearts(T), T);
    const back = await relaunch(hearts, T + 3 * R);
    expect(back).toMatchObject({ hearts: 4, held: false });
    expect(msToNextHeart(back, T + 3 * R)).toBe(R);
    // Once only.
    expect((await relaunch(back, T + 3 * R)).hearts).toBe(4);
  });

  it('counts earned refills before taking the heart for a kill', async () => {
    const { hearts } = startAttempt(withHearts(2), T);
    expect((await relaunch(hearts, T + 2 * R)).hearts).toBe(3);
  });

  it('gives the heart back on a revive and risks it again', async () => {
    const failed = failAttempt(startAttempt(initialHearts(T), T).hearts, T);
    const revived = reviveAttempt(failed, T + 2_000);
    expect(revived).toMatchObject({ hearts: 5, anchor: null, held: true });
    expect(winAttempt(revived, T + 3_000).hearts).toBe(5);
    expect(failAttempt(revived, T + 3_000).hearts).toBe(4);
    expect((await relaunch(revived, T + 4_000)).hearts).toBe(4);
    // From the last heart too.
    expect(reviveAttempt(failAttempt(startAttempt(withHearts(1), T).hearts, T), T).hearts).toBe(1);
  });

  it('refuses a try with no hearts', () => {
    const refused = startAttempt(withHearts(0), T);
    expect(refused).toMatchObject({ held: false, hearts: { hearts: 0, held: false } });
    expect(failAttempt(refused.hearts, T).hearts).toBe(0);
  });

  it('makes levels 1 to 3, the untimed ones, free', () => {
    expect([1, 2, 3, 4, 5, 40].map(costsHeart)).toEqual([false, false, false, true, true, true]);
    for (const level of [1, 2, 3]) expect(levelSpec(level).timeLimit).toBeNull();
  });
});

describe('hints', () => {
  const offer = (used: number, openWords = 5) => hintOffer({ used, openWords });

  it('gives one free hint, then asks how to pay for each further one', () => {
    expect(HINTS_PER_ATTEMPT).toBe(1);
    expect(REWARDED_HINTS_PER_ATTEMPT).toBe(Infinity);
    expect(offer(0)).toBe('free');
    expect(offer(1)).toBe('choose');
    expect(offer(20)).toBe('choose');
    expect(offer(0, 0)).toBe('off');
    expect(offer(1, 0)).toBe('off');
  });

  it('offers a video only with an ad ready and under the cap', () => {
    const video = (adReady: boolean, videoUsed = 0, videoLimit?: number) => hintChoices({ openWords: 3, balance: 0, adReady, videoUsed, videoLimit }).video;
    expect(video(true, 20)).toBe(true);
    expect(video(false)).toBe(false);
    expect(video(true, 2, 2)).toBe(false);
  });

  it('shows the meter and the badge that comes first', () => {
    expect(hintButtonLook({ offer: 'free', balance: 120, adReady: true })).toEqual({ fill: 1, ready: true, badge: 'free' });
    expect(hintButtonLook({ offer: 'choose', balance: 100, adReady: true })).toEqual({ fill: 1, ready: true, badge: 'gem' });
    expect(hintButtonLook({ offer: 'choose', balance: 40, adReady: true })).toEqual({ fill: 0.4, ready: false, badge: 'ad' });
    expect(hintButtonLook({ offer: 'choose', balance: 0, adReady: false })).toEqual({ fill: 0, ready: false, badge: null });
    expect(hintButtonLook({ offer: 'off', balance: 500, adReady: true })).toEqual({ fill: 1, ready: false, badge: null });
  });

  it('points at a word that is neither found nor hinted', () => {
    expect(pickHint(3, [0, 2], [], () => 0.9)).toBe(1);
    expect(pickHint(4, [], [2], () => 0.99)).toBe(3);
    expect(pickHint(2, [0], [1])).toBeNull();
  });

  it('keeps the clock still through the question and the ad, then carries on', async () => {
    const clock = createPlayClock();
    const flags = { boardReady: true, paused: false, lost: false, tip: false, covered: false, finished: false };
    let now = 0;
    const apply = (covered: boolean) => (clockRuns({ ...flags, covered }) ? clock.start(now) : clock.stop(now));

    apply(false);
    now = 10_000;
    apply(true); // the question opens
    now = 14_000;
    const granted = await watchForReward(async () => {
      now = 45_000;
      return true;
    });
    expect(granted).toBe(true);
    expect(clock.elapsed(now)).toBe(10_000);
    apply(false);
    expect(clock.elapsed(now + 2_000)).toBe(12_000);
  });

  it('grants nothing for an ad that is cancelled or breaks', async () => {
    expect(await watchForReward(async () => false)).toBe(false);
    expect(await watchForReward(async () => Promise.reject(new Error('no fill')))).toBe(false);
  });

  it('stops the clock for pause, tips and the lose sheet as well', () => {
    const flags = { boardReady: true, paused: false, lost: false, tip: false, covered: false, finished: false };
    expect(clockRuns(flags)).toBe(true);
    for (const key of ['paused', 'lost', 'tip', 'covered', 'finished'] as const) expect(clockRuns({ ...flags, [key]: true })).toBe(false);
    expect(clockRuns({ ...flags, boardReady: false })).toBe(false);
  });
});
