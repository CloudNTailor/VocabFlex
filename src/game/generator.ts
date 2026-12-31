import { Rng, shuffle } from './rng';
import { Cell, Placement, Puzzle } from './types';

type Direction = { dr: number; dc: number };

const DIRECTIONS: Direction[] = [
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 1, dc: 1 },
  { dr: -1, dc: 1 },
  { dr: 0, dc: -1 },
  { dr: -1, dc: 0 },
  { dr: -1, dc: -1 },
  { dr: 1, dc: -1 },
];

/** Splits into letters; keeps non-BMP characters whole. */
export function toLetters(word: string): string[] {
  return Array.from(word);
}

const reverse = (word: string) => toLetters(word).reverse().join('');

/** True when one word is hidden inside the other, forwards or backwards. */
export function overlapsAsSubstring(a: string, b: string): boolean {
  const ra = reverse(a);
  const rb = reverse(b);
  return a === rb || a.includes(b) || b.includes(a) || a.includes(rb) || b.includes(ra);
}

/**
 * Number of cells the word would share with letters already on the grid, or -1
 * if it doesn't fit there. Mirrors the original app's scoring.
 */
function fitScore(
  grid: (string | null)[][],
  letters: string[],
  size: number,
  row: number,
  col: number,
  { dr, dc }: Direction,
): number {
  const endRow = row + dr * (letters.length - 1);
  const endCol = col + dc * (letters.length - 1);
  if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) return -1;

  let score = 0;
  for (let i = 0; i < letters.length; i++) {
    const existing = grid[row + dr * i][col + dc * i];
    if (existing === null) continue;
    if (existing !== letters[i]) return -1;
    score++;
  }
  // A word lying entirely on existing letters would share its cells with another.
  return score === letters.length ? -1 : score;
}

/** How many distinct straight runs of cells spell the word, in either direction. */
export function countOccurrences(grid: string[][], word: string): number {
  const letters = toLetters(word);
  const size = grid.length;
  const runs = new Set<string>();
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const { dr, dc } of DIRECTIONS) {
        const endRow = row + dr * (letters.length - 1);
        const endCol = col + dc * (letters.length - 1);
        if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
        if (letters.every((letter, i) => grid[row + dr * i][col + dc * i] === letter)) {
          const ends = [row * size + col, endRow * size + endCol].sort((a, b) => a - b);
          runs.add(ends.join('-'));
        }
      }
    }
  }
  return runs.size;
}

export interface GenerateOptions {
  /**
   * One entry per word wanted: upper-cased candidates in order of preference.
   * The first candidate that fits is placed.
   */
  slots: string[][];
  size: number;
  rng: Rng;
}

/**
 * Places one word per slot, like the original app: each word goes where it
 * overlaps the most existing letters. Words hidden in one another are skipped,
 * and the remaining cells are filled with letters drawn from the placed words.
 */
export function generatePuzzle({ slots, size, rng }: GenerateOptions): Puzzle {
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array<string | null>(size).fill(null));
  const placements: Placement[] = [];
  const order = shuffle(
    Array.from({ length: size * size }, (_, i) => i),
    rng,
  );

  const place = (word: string): boolean => {
    const letters = toLetters(word);
    if (letters.length < 2 || letters.length > size) return false;
    if (placements.some((p) => overlapsAsSubstring(word, p.word))) return false;

    const directions = shuffle(DIRECTIONS, rng);
    let best: { row: number; col: number; dir: Direction } | null = null;
    let bestScore = -1;
    for (const index of order) {
      const row = Math.floor(index / size);
      const col = index % size;
      for (const dir of directions) {
        const score = fitScore(grid, letters, size, row, col, dir);
        if (score > bestScore) {
          best = { row, col, dir };
          bestScore = score;
        }
      }
    }
    if (!best) return false;

    const cells: Cell[] = [];
    for (let i = 0; i < letters.length; i++) {
      const row = best.row + best.dir.dr * i;
      const col = best.col + best.dir.dc * i;
      grid[row][col] = letters[i];
      cells.push({ row, col });
    }
    placements.push({ word, cells });
    return true;
  };

  for (const candidates of slots) candidates.some(place);

  const pool = placements.flatMap((p) => toLetters(p.word));
  const filler = pool.length > 0 ? pool : ['A'];
  const filledGrid = grid.map((rowCells) =>
    rowCells.map((letter) => letter ?? filler[Math.floor(rng() * filler.length)]),
  );

  return { size, grid: filledGrid, placements };
}
