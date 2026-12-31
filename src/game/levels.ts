/**
 * The level curve. A level is fully described by its number: nothing here may
 * depend on database ids or row order, so the word database can be swapped.
 */
export type ListMode = 'shown' | 'lengths';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'boss';
/** Highest word tier a level draws from; rare words (3) are not used yet. */
export type LevelTier = 1 | 2;

export interface LevelSpec {
  level: number;
  size: number;
  wordCount: number;
  minLength: number;
  maxLength: number;
  maxTier: LevelTier;
  /** Countdown in seconds, or null for an untimed level. */
  timeLimit: number | null;
  /** Untimed levels only: whether an elapsed clock is shown. */
  showElapsed: boolean;
  list: ListMode;
  difficulty: Difficulty;
}

/** First level with a countdown (and so the first that can be lost). */
export const FIRST_TIMED_LEVEL = 4;
/** Untimed tutorial levels can't be failed on time, and leaving them is free. */
export const costsHeart = (level: number) => level >= FIRST_TIMED_LEVEL;
/** First level that hides the words and shows only their lengths. */
export const FIRST_LENGTHS_LEVEL = 10;

export function isBossLevel(level: number): boolean {
  return level === 15 || level === 20 || (level >= 30 && level % 10 === 0);
}

type Row = [size: number, wordCount: number, maxLength: number, time: number | null, list: ListMode, difficulty: Difficulty];

/** Levels 1-20 are hand-tuned. */
const EARLY: Row[] = [
  [5, 4, 4, null, 'shown', 'easy'],
  [5, 4, 4, null, 'shown', 'easy'],
  [6, 5, 5, null, 'shown', 'easy'],
  [6, 5, 5, 180, 'shown', 'easy'],
  [6, 5, 5, 180, 'shown', 'easy'],
  [7, 6, 6, 180, 'shown', 'medium'],
  [7, 6, 6, 180, 'shown', 'medium'],
  [7, 7, 6, 180, 'shown', 'medium'],
  [8, 8, 7, 210, 'shown', 'medium'],
  [8, 7, 7, 210, 'lengths', 'medium'],
  [8, 8, 7, 210, 'shown', 'medium'],
  [8, 9, 7, 210, 'lengths', 'medium'],
  [8, 8, 8, 240, 'lengths', 'medium'],
  [9, 9, 8, 240, 'lengths', 'medium'],
  [9, 10, 8, 270, 'shown', 'boss'],
  [9, 9, 8, 240, 'lengths', 'hard'],
  [9, 10, 8, 270, 'lengths', 'hard'],
  [10, 10, 8, 270, 'lengths', 'hard'],
  [10, 11, 8, 300, 'lengths', 'hard'],
  [10, 12, 8, 300, 'shown', 'boss'],
];

export function levelSpec(level: number): LevelSpec {
  if (!Number.isInteger(level) || level < 1) throw new Error(`Invalid level: ${level}`);
  const make = (minLength: number, [size, wordCount, maxLength, timeLimit, list, difficulty]: Row): LevelSpec => ({
    level,
    size,
    wordCount,
    minLength,
    maxLength,
    // The hand-tuned levels use common words only; uncommon ones join from 21.
    maxTier: level <= EARLY.length ? 1 : 2,
    timeLimit,
    showElapsed: level === 3,
    list,
    difficulty,
  });
  if (level <= EARLY.length) return make(3, EARLY[level - 1]);

  // 21+: grid grows 10 -> 12 over twenty levels, then stays. Bosses every 10th,
  // and every 4th level is a breather.
  const tier = Math.min(2, Math.floor((level - 21) / 10));
  let size = 10 + tier;
  let wordCount = 10 + tier + (level % 3);
  let list: ListMode = level % 3 === 0 ? 'shown' : 'lengths';
  let difficulty: Difficulty = level % 2 === 0 ? 'medium' : 'hard';
  if (isBossLevel(level)) {
    size = Math.min(12, size + 1);
    wordCount = Math.min(14, wordCount + 2);
    list = 'shown';
    difficulty = 'boss';
  } else if (level % 4 === 0) {
    size = Math.max(10, size - 1);
    wordCount = Math.max(10, wordCount - 2);
    list = 'shown';
    difficulty = 'easy';
  }
  const time = difficulty === 'boss' ? 360 : 300 + (size - 10) * 30;
  return make(4, [size, wordCount, 9, time, list, difficulty]);
}
