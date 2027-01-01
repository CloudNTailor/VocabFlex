/**
 * Bonus words: accept-list words on the board that are not this level's targets.
 * Pure logic; the word lookup itself belongs to the word source.
 */
import { toLetters } from './generator';
import { Cell, Puzzle } from './types';

export const BONUS_MIN_LENGTH = 3;
export const BONUS_MAX_LENGTH = 12;

/** The letters under a selection, in the order they were swiped. */
export const readCells = (grid: string[][], cells: Cell[]): string => cells.map((c) => grid[c.row][c.col]).join('');

/** What a swipe that matched no target could earn a bonus for, or null. */
export function bonusCandidate(puzzle: Puzzle, cells: Cell[]): string | null {
  if (cells.length < BONUS_MIN_LENGTH || cells.length > BONUS_MAX_LENGTH) return null;
  const word = readCells(puzzle.grid, cells);
  return puzzle.placements.some((p) => p.word === word) ? null : word;
}

/** Every distinct candidate a player could swipe on a board, in all eight directions. */
export function bonusRuns(puzzle: Puzzle): string[] {
  const targets = new Set(puzzle.placements.map((p) => p.word));
  const runs = new Set<string>();
  const { size, grid } = puzzle;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const dr of [-1, 0, 1]) {
        for (const dc of [-1, 0, 1]) {
          if (!dr && !dc) continue;
          let word = '';
          for (let i = 0; i < BONUS_MAX_LENGTH; i++) {
            const r = row + dr * i;
            const c = col + dc * i;
            if (r < 0 || r >= size || c < 0 || c >= size) break;
            word += grid[r][c];
            if (toLetters(word).length >= BONUS_MIN_LENGTH && !targets.has(word)) runs.add(word);
          }
        }
      }
    }
  }
  return [...runs];
}
