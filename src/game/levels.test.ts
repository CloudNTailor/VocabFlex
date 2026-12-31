import { describe, expect, it } from 'vitest';
import webWords from '../db/web-words.json';
import { listWordSource, WordSource } from '../db/words';
import { countOccurrences, toLetters } from './generator';
import { buildLevelPuzzle } from './levelPuzzle';
import { isBossLevel, levelSpec } from './levels';

const LEVELS = Array.from({ length: 300 }, (_, i) => i + 1);

describe('levelSpec', () => {
  it('stays within the design limits', () => {
    for (const level of LEVELS) {
      const s = levelSpec(level);
      expect(s.size).toBeGreaterThanOrEqual(5);
      expect(s.size).toBeLessThanOrEqual(12);
      expect(s.wordCount).toBeGreaterThanOrEqual(4);
      expect(s.wordCount).toBeLessThanOrEqual(14);
      expect(s.maxLength).toBeLessThanOrEqual(s.size);
      expect(s.difficulty === 'boss').toBe(isBossLevel(level));
      if (isBossLevel(level)) expect(s.list).toBe('shown');
    }
  });

  it('follows the curve at its milestones', () => {
    expect([1, 2, 3].map((l) => levelSpec(l).timeLimit)).toEqual([null, null, null]);
    expect(levelSpec(3).showElapsed).toBe(true);
    expect(levelSpec(4).timeLimit).toBe(180);
    expect(LEVELS.slice(0, 9).every((l) => levelSpec(l).list === 'shown')).toBe(true);
    expect(levelSpec(10).list).toBe('lengths');
    expect([15, 20, 30, 40].every(isBossLevel)).toBe(true);
    expect(levelSpec(24).difficulty).toBe('easy');
    expect(levelSpec(500)).toMatchObject({ size: 12, difficulty: 'boss' });
    expect(levelSpec(44)).toMatchObject({ size: 11, difficulty: 'easy' });
    expect(levelSpec(501).size).toBe(12);
  });

  it('uses common words first and adds uncommon ones later', () => {
    expect(LEVELS.slice(0, 20).every((l) => levelSpec(l).maxTier === 1)).toBe(true);
    expect(LEVELS.slice(20).every((l) => levelSpec(l).maxTier === 2)).toBe(true);
  });

  it('rejects impossible level numbers', () => {
    expect(() => levelSpec(0)).toThrow();
    expect(() => levelSpec(1.5)).toThrow();
  });
});

describe('buildLevelPuzzle', () => {
  const source = listWordSource(webWords);

  it('is deterministic for a language and level, and differs between them', async () => {
    const a = await buildLevelPuzzle(source, 'en', 12);
    expect(await buildLevelPuzzle(source, 'en', 12)).toEqual(a);
    expect((await buildLevelPuzzle(source, 'en', 13)).grid).not.toEqual(a.grid);
    expect((await buildLevelPuzzle(source, 'tr', 12)).grid).not.toEqual(a.grid);
  });

  it('does not depend on the order the word list is stored in', async () => {
    const reversed = listWordSource({ en: { ...webWords.en, tiers: webWords.en.tiers.map((t) => [...t].reverse()) } });
    expect(await buildLevelPuzzle(reversed, 'en', 25)).toEqual(await buildLevelPuzzle(source, 'en', 25));
  });

  it('places the requested number of words, each found exactly once', async () => {
    for (const language of ['en', 'tr'] as const) {
      for (const level of [1, 2, 3, 4, 9, 10, 15, 20, 21, 30, 41, 50]) {
        const spec = levelSpec(level);
        const puzzle = await buildLevelPuzzle(source, language, level);
        expect(puzzle.size).toBe(spec.size);
        expect(puzzle.placements).toHaveLength(spec.wordCount);
        for (const { word, cells } of puzzle.placements) {
          expect(cells.map((c) => puzzle.grid[c.row][c.col]).join('')).toBe(word);
          expect(toLetters(word).length).toBeLessThanOrEqual(spec.size);
          expect(countOccurrences(puzzle.grid, word)).toBe(1);
        }
      }
    }
  });

  it('fails clearly when there are no words', async () => {
    const empty: WordSource = listWordSource({});
    await expect(buildLevelPuzzle(empty, 'en', 1)).rejects.toThrow('No words');
  });
});
