import { describe, expect, it } from 'vitest';
import { countOccurrences, generatePuzzle, overlapsAsSubstring, toLetters } from './generator';
import { seededRng } from './rng';
import { lineCells, matchPlacement } from './selection';

/** Pseudo-words so tests don't depend on the real database. */
function fakeWords(count: number, seed: number): string[] {
  const rng = seededRng(seed);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return Array.from({ length: count }, () => {
    const length = 3 + Math.floor(rng() * 6);
    return Array.from({ length }, () => alphabet[Math.floor(rng() * alphabet.length)]).join('');
  });
}

/** Slots that all draw on the same candidate list, one per word wanted. */
const slotsFrom = (words: string[], count: number) => Array.from({ length: count }, () => words);

describe('generatePuzzle', () => {
  for (const size of [5, 8, 10, 12]) {
    it(`builds a legible ${size}x${size} grid`, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const puzzle = generatePuzzle({ slots: slotsFrom(fakeWords(100, seed).filter((w) => w.length <= size), 6), size, rng: seededRng(seed) });

        expect(puzzle.grid).toHaveLength(size);
        puzzle.grid.forEach((row) => expect(row).toHaveLength(size));
        expect(puzzle.placements.length).toBeGreaterThan(0);

        for (const { word, cells } of puzzle.placements) {
          expect(cells.map((c) => puzzle.grid[c.row][c.col]).join('')).toBe(word);
        }
      }
    });
  }

  it('never places words hidden in one another', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const puzzle = generatePuzzle({
        slots: slotsFrom(['CAT', 'CATALOG', 'LOG', 'DOG', 'TAC', 'GOD', 'BIRD'], 5),
        size: 8,
        rng: seededRng(seed),
      });
      const placed = puzzle.placements.map((p) => p.word);
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          expect(overlapsAsSubstring(placed[i], placed[j])).toBe(false);
        }
      }
    }
  });

  it('falls back to the next candidate when a word is too long', () => {
    const puzzle = generatePuzzle({ slots: [['EXTRAORDINARILY', 'CAT']], size: 8, rng: seededRng(3) });
    expect(puzzle.placements.map((p) => p.word)).toEqual(['CAT']);
  });

  it('keeps non-ASCII letters whole', () => {
    expect(toLetters('ÇİĞ')).toEqual(['Ç', 'İ', 'Ğ']);
    const puzzle = generatePuzzle({ slots: [['ÇAĞRI']], size: 8, rng: seededRng(2) });
    expect(puzzle.placements[0].cells).toHaveLength(5);
  });

  it('counts each run of cells once, including palindromes', () => {
    const grid = [['A', 'B', 'A'], ['X', 'X', 'X'], ['X', 'X', 'X']];
    expect(countOccurrences(grid, 'ABA')).toBe(1);
  });
});

describe('overlapsAsSubstring', () => {
  it('detects forward, backward and containing words', () => {
    expect(overlapsAsSubstring('CATALOG', 'LOG')).toBe(true);
    expect(overlapsAsSubstring('CATALOG', 'GOL')).toBe(true);
    expect(overlapsAsSubstring('STAR', 'RATS')).toBe(true);
    expect(overlapsAsSubstring('CAT', 'DOG')).toBe(false);
  });
});

describe('lineCells', () => {
  it('returns just the start for a tap', () => {
    expect(lineCells({ row: 2, col: 2 }, { row: 2, col: 2 }, 10)).toEqual([{ row: 2, col: 2 }]);
  });

  it('follows horizontal, vertical and diagonal drags', () => {
    expect(lineCells({ row: 1, col: 1 }, { row: 1, col: 4 }, 10)).toHaveLength(4);
    expect(lineCells({ row: 1, col: 1 }, { row: 4, col: 1 }, 10)).toHaveLength(4);
    expect(lineCells({ row: 1, col: 1 }, { row: 4, col: 4 }, 10).at(-1)).toEqual({ row: 4, col: 4 });
  });

  it('snaps a wobbly drag to the nearest direction', () => {
    const cells = lineCells({ row: 3, col: 0 }, { row: 4, col: 5 }, 10);
    expect(cells.every((c) => c.row === 3)).toBe(true);
    expect(cells).toHaveLength(6);
  });

  it('stays inside the grid', () => {
    expect(lineCells({ row: 0, col: 0 }, { row: 0, col: 20 }, 5)).toHaveLength(5);
  });
});

describe('matchPlacement', () => {
  const puzzle = generatePuzzle({ slots: [['CAT']], size: 6, rng: seededRng(11) });
  const [placement] = puzzle.placements;

  it('matches forwards and backwards', () => {
    expect(matchPlacement(placement.cells, puzzle.placements)).toBe(0);
    expect(matchPlacement([...placement.cells].reverse(), puzzle.placements)).toBe(0);
  });

  it('rejects partial or unrelated selections', () => {
    expect(matchPlacement(placement.cells.slice(0, 2), puzzle.placements)).toBe(-1);
    expect(matchPlacement([{ row: 0, col: 0 }, { row: 0, col: 1 }], [])).toBe(-1);
  });

  it('skips already-found words so words sharing cells can each be found', () => {
    const cells = [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
    ];
    const placements = [
      { word: 'ABC', cells },
      { word: 'CBA', cells: [...cells].reverse() },
    ];
    expect(matchPlacement(cells, placements)).toBe(0);
    expect(matchPlacement(cells, placements, [0])).toBe(1);
    expect(matchPlacement(cells, placements, [0, 1])).toBe(-1);
  });
});
