/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
  },
}));

import build from '../db/wordsBuild.json';
import { listWordSource, sqliteWordSource } from '../db/words';
import { bonusCandidate, bonusRuns } from './bonus';
import { completeBonusLevels, GemState, hasFoundBonus, levelBonus, NO_GEMS, recordBonus, sanitizeGems, spendGems } from './gems';
import { createHintPurchase, GEM_HINT_COST, hintChoices } from './hints';
import { loadState, STORAGE_KEYS, write } from './storage';
import { Cell, Puzzle } from './types';

const row = (r: number, from: number, to: number): Cell[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => ({ row: r, col: from + Math.sign(to - from) * i }));

// CATCH along the top, PEAR-free filler below.
const puzzle: Puzzle = {
  size: 5,
  grid: [Array.from('CATCH'), Array.from('EHTXX'), Array.from('XXXXX'), Array.from('XXXXX'), Array.from('XXXXX')],
  placements: [{ word: 'CATCH', cells: row(0, 0, 4) }],
};

const find = (state: GemState, words: string[], level = 12) =>
  words.reduce((next, word) => recordBonus(next, 'en', level, word).state, state);

describe('bonus candidates', () => {
  it('reads the swiped direction, including words inside a target', () => {
    expect(bonusCandidate(puzzle, row(0, 0, 2))).toBe('CAT');
    expect(bonusCandidate(puzzle, row(0, 2, 0))).toBe('TAC');
    expect(bonusCandidate(puzzle, row(1, 2, 0))).toBe('THE');
  });

  it('leaves out targets and anything under 3 letters', () => {
    expect(bonusCandidate(puzzle, row(0, 0, 4))).toBeNull();
    expect(bonusCandidate(puzzle, row(0, 0, 1))).toBeNull();
    expect(bonusRuns(puzzle)).toContain('THE');
    expect(bonusRuns(puzzle)).not.toContain('CATCH');
  });
});

describe('accept list', () => {
  const db = new DatabaseSync(`assets/db/${build.databaseName}`, { readOnly: true });
  const source = sqliteWordSource({
    getFirstAsync: async (sql: string, params: string[]) => db.prepare(sql).get(...params) ?? null,
  } as unknown as SQLiteDatabase);

  it('holds inflections, past tenses and small words', async () => {
    for (const word of ['THE', 'CAT', 'DOGS', 'RAN', 'WENT', 'MICE']) expect([word, await source.isAccepted('en', word)]).toEqual([word, true]);
    for (const word of ['KEDİLER', 'GELDİ', 'EVDE', 'IŞIK']) expect([word, await source.isAccepted('tr', word)]).toEqual([word, true]);
  });

  it('keeps the dotted and dotless i apart', async () => {
    expect(await source.isAccepted('tr', 'IŞIK')).toBe(true);
    expect(await source.isAccepted('tr', 'İŞİK')).toBe(false);
  });

  it('gives no reaction to offensive words or names', async () => {
    for (const word of ['FUCK', 'FUCKS', 'SLUTS', 'TWATS', 'ASSES', 'LONDON', 'MICHAEL']) expect([word, await source.isAccepted('en', word)]).toEqual([word, false]);
    for (const word of ['SİKİŞME', 'SİKTİRMEK', 'AMCIK', 'OROSPULAR', 'GÖTÜM']) expect([word, await source.isAccepted('tr', word)]).toEqual([word, false]);
    // Ordinary words that merely start the same way.
    for (const word of ['SİKKE', 'GÖTÜR', 'AMCA', 'AMA']) expect([word, await source.isAccepted('tr', word)]).toEqual([word, true]);
  });

  it('answers the same way on web', async () => {
    const web = listWordSource({}, { en: ['CAT'] });
    expect(await web.isAccepted('en', 'CAT')).toBe(true);
    expect(await web.isAccepted('tr', 'CAT')).toBe(false);
  });
});

describe('gems', () => {
  beforeEach(() => store.clear());

  it('pays 5 for each of the first 5 words, then only lists them', () => {
    const five = find(NO_GEMS, ['ONE', 'TWO', 'SIX', 'TEN', 'THE']);
    expect(five.balance).toBe(25);
    const sixth = recordBonus(five, 'en', 12, 'CAT');
    expect(sixth).toMatchObject({ outcome: 'unpaid', gems: 0 });
    expect(levelBonus(sixth.state, 'en', 12)).toMatchObject({ paid: 5, found: ['ONE', 'TWO', 'SIX', 'TEN', 'THE', 'CAT'] });
    expect(sixth.state.balance).toBe(25);
  });

  it('records and pays a word once per level per language', () => {
    const first = recordBonus(NO_GEMS, 'en', 12, 'CAT');
    expect(first).toMatchObject({ outcome: 'paid', gems: 5 });
    const again = recordBonus(first.state, 'en', 12, 'CAT');
    expect(again).toMatchObject({ outcome: 'duplicate', gems: 0 });
    expect(again.state).toBe(first.state);
    // Another level and another language have their own lists, and one balance.
    const elsewhere = recordBonus(recordBonus(first.state, 'en', 13, 'CAT').state, 'tr', 12, 'CAT');
    expect(elsewhere.state.balance).toBe(15);
  });

  it('keeps the paid count across retries and relaunches', async () => {
    await write(STORAGE_KEYS.gems, find(NO_GEMS, ['ONE', 'TWO', 'SIX']));
    const restored = (await loadState(0)).gems;
    const retried = find(restored, ['ONE', 'TWO', 'TEN', 'THE', 'CAT']);
    expect(retried.balance).toBe(25);
    expect(levelBonus(retried, 'en', 12)).toMatchObject({ paid: 5, completed: false });
  });

  it('pays on the tutorial levels', () => {
    for (const level of [1, 2, 3]) expect(recordBonus(NO_GEMS, 'en', level, 'CAT').gems).toBe(5);
  });

  it('never pays a completed level again, but still lists its words', () => {
    const won = completeBonusLevels(find(NO_GEMS, ['ONE']), 'en', [12]);
    const replay = recordBonus(won, 'en', 12, 'TWO');
    expect(replay).toMatchObject({ outcome: 'unpaid', gems: 0 });
    expect(levelBonus(replay.state, 'en', 12).found).toEqual(['ONE', 'TWO']);
    // Won before there was a record of it.
    const old = recordBonus(NO_GEMS, 'en', 3, 'CAT', true);
    expect(old).toMatchObject({ outcome: 'unpaid' });
    // The flag stays once progress no longer says so (a reset).
    expect(recordBonus(old.state, 'en', 3, 'TEN', false).gems).toBe(0);
  });

  it('starts empty and survives garbage', async () => {
    expect((await loadState(0)).gems).toEqual(NO_GEMS);
    expect(sanitizeGems('x')).toEqual(NO_GEMS);
    expect(sanitizeGems({ balance: -5, levels: { xx: {}, en: { 4: { found: ['A', 'A', 3], paid: 99 } } } })).toEqual({
      balance: 0,
      levels: { en: { 4: { found: ['A'], paid: 5, completed: false } } },
    });
  });
});

describe('gem hints', () => {
  const wallet = (balance: number) => {
    const held = { state: { ...NO_GEMS, balance }, given: 0 };
    const buy = (purchase: ReturnType<typeof createHintPurchase>, openWords = 3) =>
      purchase.buy({
        openWords,
        spend: (cost) => {
          const next = spendGems(held.state, cost);
          if (next) held.state = next;
          return !!next;
        },
        give: () => held.given++,
      });
    return { held, buy };
  };

  it('takes exactly 100 once, even on a double tap', () => {
    const { held, buy } = wallet(250);
    const prompt = createHintPurchase();
    expect(buy(prompt)).toBe(true);
    expect(buy(prompt)).toBe(false);
    expect(held).toMatchObject({ state: { balance: 150 }, given: 1 });
    // The next opening of the prompt can buy again.
    expect(buy(createHintPurchase())).toBe(true);
    expect(held.state.balance).toBe(50);
  });

  it('charges nothing below 100 or with no word left to hint', () => {
    const poor = wallet(99);
    expect(poor.buy(createHintPurchase())).toBe(false);
    expect(poor.held).toMatchObject({ state: { balance: 99 }, given: 0 });
    const done = wallet(500);
    expect(done.buy(createHintPurchase(), 0)).toBe(false);
    expect(done.held).toMatchObject({ state: { balance: 500 }, given: 0 });
    expect(GEM_HINT_COST).toBe(100);
  });

  it('offers gems at 100, and nothing with no word left to hint', () => {
    expect(hintChoices({ openWords: 2, balance: 99, adReady: false })).toEqual({ gems: false, video: false });
    expect(hintChoices({ openWords: 2, balance: 100, adReady: true })).toEqual({ gems: true, video: true });
    expect(hintChoices({ openWords: 0, balance: 500, adReady: true })).toEqual({ gems: false, video: false });
  });

  it('remembers that a bonus word was ever found', () => {
    expect(hasFoundBonus(NO_GEMS)).toBe(false);
    expect(hasFoundBonus(find(NO_GEMS, ['CAT'], 2))).toBe(true);
  });
});
