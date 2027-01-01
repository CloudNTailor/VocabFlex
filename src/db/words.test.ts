/// <reference types="node" />
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { describe, expect, it } from 'vitest';
import { buildLevelPuzzle } from '../game/levelPuzzle';
import rules from '../../data/languages.json';
import { LANGUAGES } from './languages';
import { verifyWordDatabase } from './verify';
import webWords from './web-words.json';
import build from './wordsBuild.json';
import { listWordSource, sqliteWordSource, WordFilter } from './words';

const lib = createRequire(import.meta.url)('../../scripts/words-lib.cjs');

/** Runs the real SQL through Node's SQLite, standing in for expo-sqlite. */
const open = (path: string) => {
  const db = new DatabaseSync(path, { readOnly: path !== ':memory:' });
  const adapter = {
    getAllAsync: async (sql: string, params: (string | number)[] = []) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, params: (string | number)[] = []) => db.prepare(sql).get(...params) ?? null,
  } as unknown as SQLiteDatabase;
  return { db, adapter, source: sqliteWordSource(adapter) };
};

const word = (text: string, tier: number, themes: string[] = []) => ({ word: text, length: Array.from(text).length, tier, themes });

describe('word sources', () => {
  const words = [
    word('PEAR', 1, ['food']), word('FIG', 3, ['food']), word('KİL', 1), word('ÇAY', 1, ['drink', 'food']),
    word('YAM', 2, ['food']), word('PLUM', 2), word('DATE', 1), word('APPLE', 1, ['food']), word('ZEBRA', 2, ['animals']),
  ];
  const sources = () => {
    const { db, source } = open(':memory:');
    lib.writeDatabase(db, { en: words }, 1);
    return [source, listWordSource({ en: lib.toWordList(words) })];
  };
  const picks = [{ length: 3, index: 0 }, { length: 3, index: 2 }, { length: 4, index: 1 }, { length: 5, index: 0 }, { length: 9, index: 0 }];

  const cases: [string, WordFilter, Record<number, number>, string[]][] = [
    ['common only', { maxTier: 1 }, { 3: 2, 4: 2, 5: 1 }, ['KİL', 'PEAR', 'APPLE']],
    ['up to uncommon', { maxTier: 2 }, { 3: 3, 4: 3, 5: 2 }, ['KİL', 'ÇAY', 'PEAR', 'APPLE']],
    ['a theme', { maxTier: 2, theme: 'food' }, { 3: 2, 4: 1, 5: 1 }, ['YAM', 'APPLE']],
    ['a theme with rare words', { maxTier: 3, theme: 'food' }, { 3: 3, 4: 1, 5: 1 }, ['FIG', 'ÇAY', 'APPLE']],
  ];

  it.each(cases)('filter by %s, the same natively and on web', async (_, filter, counts, expected) => {
    for (const source of sources()) {
      expect(await source.countByLength('en', 3, 5, filter)).toEqual(counts);
      expect(await source.wordsAt('en', picks, filter)).toEqual(expected);
    }
  });
});

describe('the built database', () => {
  const path = `assets/db/${build.databaseName}`;

  it('holds every shipped language and passes the launch check', async () => {
    expect(Object.keys(rules)).toEqual(LANGUAGES.map((l) => l.code));
    expect(Object.keys(build.counts)).toEqual(LANGUAGES.map((l) => l.code));
    await verifyWordDatabase(open(path).adapter);
  });

  it('fails the launch check when words are missing', async () => {
    const { db, adapter } = open(':memory:');
    lib.writeDatabase(db, { en: [word('PEAR', 1)], tr: [word('ÇAY', 1)] }, build.contentVersion, { en: ['CAT'], tr: ['ÇAY'] });
    await verifyWordDatabase(adapter);
    // The accept list ends the file, so a copy cut short loses its last word first.
    db.exec("DELETE FROM accept_word WHERE language = 'tr'");
    await expect(verifyWordDatabase(adapter)).rejects.toThrow('accept');
    db.exec("INSERT INTO accept_word VALUES ('tr', 'ÇAY')");
    db.exec("DELETE FROM word WHERE language = 'tr'");
    await expect(verifyWordDatabase(adapter)).rejects.toThrow('tr');
  });

  it('gives the same full levels as the web words', async () => {
    const { source } = open(path);
    const web = listWordSource(webWords);
    for (const { code } of LANGUAGES) {
      for (const level of [1, 10, 30, 100]) {
        const puzzle = await buildLevelPuzzle(source, code, level);
        expect(puzzle.placements.length).toBeGreaterThanOrEqual(4);
        expect(await buildLevelPuzzle(web, code, level)).toEqual(puzzle);
      }
    }
  });
});

describe('build checks', () => {
  const row = (text: string, extra: Record<string, string> = {}) => ({
    word: text, frequency_tier: 'common', status: 'approved', source: 'test', themes: '', part_of_speech: 'noun', ...extra,
  });
  const check = (language: 'en' | 'tr', rows: object[], blocklist: string[] = []) =>
    lib.checkWords({ rows, rules: rules[language], themes: new Set(['food', 'drink', 'home', 'city']), blocklist: new Set(blocklist) });

  it('upper-cases with the language: i and ı stay apart in Turkish', () => {
    expect(check('tr', [row('inci'), row('ışık')]).words.map((w: { word: string }) => w.word)).toEqual(['İNCİ', 'IŞIK']);
    expect(check('en', [row('inch')]).words[0].word).toBe('INCH');
    // The same letters are two different Turkish words.
    expect(check('tr', [row('sis'), row('sıs')]).errors).toEqual([]);
  });

  it('folds Turkish circumflexes, but never silently', () => {
    expect(lib.foldWord('hâlâ', rules.tr)).toBe('hala');
    expect(lib.foldWord('millî', rules.tr)).toBe('milli');
    expect(check('tr', [row('kâğıt')]).errors[0]).toContain('folding to "kağıt"');
    // A decomposed ç is changed by NFC.
    expect(check('tr', [row('c\u0327ay')]).errors[0]).toContain('NFC');
  });

  it.each([
    ['en', 'café', 'alphabet'],
    ['tr', 'web', 'alphabet'],
    ['en', 'ox', 'length 2'],
    ['en', 'abcdefghijklm', 'length 13'],
    ['en', 'ice cream', 'letters only'],
    ['en', 'x-ray', 'letters only'],
    ['en', "o'clock", 'letters only'],
    ['en', 'mp3', 'letters only'],
    ['en', 'Paris', 'lower case'],
  ] as const)('rejects %s "%s"', (language, text, why) => {
    const { words, errors } = check(language, [row(text)]);
    expect(words).toEqual([]);
    expect(errors[0]).toContain(why);
  });

  it('rejects duplicates, blocked words and bad themes', () => {
    expect(check('en', [row('pear'), row('pear')]).errors[0]).toContain('duplicate');
    expect(check('en', [row('pear')], ['pear']).errors[0]).toContain('blocklist');
    expect(check('en', [row('pear', { themes: 'fruit' })]).errors[0]).toContain('unknown theme');
    expect(check('en', [row('pear', { themes: 'food;drink;home;city' })]).errors[0]).toContain('at most 3');
  });

  it('ships approved rows only', () => {
    const result = check('en', [row('pear', { status: 'blocked' }), row('plum', { status: 'draft' }), row('date')], ['pear']);
    expect(result.errors).toEqual([]);
    expect(result.words.map((w: { word: string }) => w.word)).toEqual(['DATE']);
  });

  it('requires enough common words at each length', () => {
    const words = (length: number, n: number) => Array.from({ length: n }, () => word('A'.repeat(length), 1));
    const enough = [3, 4, 5, 6, 7, 8, 9].flatMap((length) => words(length, 100));
    expect(lib.checkCoverage(enough)).toEqual([]);
    expect(lib.checkCoverage(enough.filter((w) => w.length !== 7))).toEqual(['only 0 common words of length 7, need 100']);
  });
});
