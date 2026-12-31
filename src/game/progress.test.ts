import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
  },
}));

import { loseHeart, MAX_HEARTS } from './hearts';
import { completeLevel, progressFor, resetLanguage, sanitizeProgress } from './progress';
import { DEFAULT_SETTINGS, loadState, STORAGE_KEYS, write } from './storage';

const T = 1_800_000_000_000;

describe('progress', () => {
  it('advances only when the current level is beaten', () => {
    const first = completeLevel({}, 'en', 1, 30);
    expect(first).toMatchObject({ advanced: true, newBest: false });
    expect(progressFor(first.progress, 'en')).toEqual({ current: 2, best: { 1: 30 } });

    const replay = completeLevel(first.progress, 'en', 1, 20);
    expect(replay).toMatchObject({ advanced: false, newBest: true });
    expect(progressFor(replay.progress, 'en')).toEqual({ current: 2, best: { 1: 20 } });
    expect(completeLevel(replay.progress, 'en', 1, 99).progress.en?.best[1]).toBe(20);
  });

  it('keeps each language separate, including on reset', () => {
    let progress = completeLevel({}, 'en', 1, 30).progress;
    progress = completeLevel(progress, 'tr', 1, 40).progress;
    progress = resetLanguage(progress, 'en');
    expect(progressFor(progress, 'en').current).toBe(1);
    expect(progressFor(progress, 'tr').current).toBe(2);
  });

  it('drops unusable saved data', () => {
    expect(sanitizeProgress({ en: { current: 0 }, xx: { current: 3, best: {} }, tr: { current: 4, best: { 1: 'a', 2: 9 } } })).toEqual({
      tr: { current: 4, best: { 2: 9 } },
    });
    expect(sanitizeProgress('nope')).toEqual({});
  });
});

describe('storage', () => {
  beforeEach(() => store.clear());

  it('starts fresh', async () => {
    const state = await loadState(T);
    expect(state).toMatchObject({ settings: DEFAULT_SETTINGS, progress: {}, tips: [] });
    expect(state.hearts.hearts).toBe(MAX_HEARTS);
  });

  it('round-trips progress, hearts and tips', async () => {
    const { progress } = completeLevel({}, 'tr', 1, 12);
    await write(STORAGE_KEYS.progress, progress);
    await write(STORAGE_KEYS.hearts, loseHeart({ hearts: 5, anchor: null, maxSeen: T, held: false }, T));
    await write(STORAGE_KEYS.tips, ['hearts']);
    const state = await loadState(T + 1);
    expect(state.progress).toEqual(progress);
    expect(state.hearts.hearts).toBe(4);
    expect(state.tips).toEqual(['hearts']);
  });

  it('ignores corrupt entries and settings from the old version', async () => {
    store.set(STORAGE_KEYS.progress, '{oops');
    store.set(STORAGE_KEYS.settings, JSON.stringify({ language: 'tr', gridSize: 15, wordCount: 500 }));
    const state = await loadState(T);
    expect(state.progress).toEqual({});
    expect(state.settings).toEqual({ ...DEFAULT_SETTINGS, language: 'tr' });
  });
});
