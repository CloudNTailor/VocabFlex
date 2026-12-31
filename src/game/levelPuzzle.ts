import { LanguageCode } from '../db/languages';
import { WordFilter, WordPick, WordSource } from '../db/words';
import { countOccurrences, generatePuzzle, toLetters } from './generator';
import { LevelSpec, levelSpec } from './levels';
import { hashSeed, Rng, seededRng, shuffle } from './rng';
import { Puzzle } from './types';

/** Candidates drawn per word length; enough to survive unplaceable or rejected words. */
const CANDIDATES_PER_LENGTH = 24;
const ATTEMPTS = 40;

/** Target length of each word, spread evenly across the level's range, longest first. */
function slotLengths(spec: LevelSpec, rng: Rng): number[] {
  const range = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
  const lengths: number[] = [];
  while (lengths.length < spec.wordCount) lengths.push(...shuffle(range, rng));
  return lengths.slice(0, spec.wordCount).sort((a, b) => b - a);
}

/** Distinct random positions within the words of one length. */
function drawIndices(total: number, wanted: number, rng: Rng): number[] {
  const picked = new Set<number>();
  while (picked.size < Math.min(wanted, total)) picked.add(Math.floor(rng() * total));
  return [...picked];
}

/**
 * Builds the puzzle for a level. Deterministic for (language, level) as long as
 * the word list itself is unchanged.
 */
export async function buildLevelPuzzle(source: WordSource, language: LanguageCode, level: number): Promise<Puzzle> {
  const spec = levelSpec(level);
  const seed = hashSeed(`${language}:${level}`);
  const rng = seededRng(seed);

  const filter: WordFilter = { maxTier: spec.maxTier };
  const counts = await source.countByLength(language, spec.minLength, spec.maxLength, filter);
  const picks: WordPick[] = [];
  for (let length = spec.minLength; length <= spec.maxLength; length++) {
    for (const index of drawIndices(counts[length] ?? 0, CANDIDATES_PER_LENGTH, rng)) picks.push({ length, index });
  }
  const words = await source.wordsAt(language, picks, filter);

  const byLength = new Map<number, string[]>();
  for (const word of new Set(words)) {
    const length = toLetters(word).length;
    byLength.set(length, [...(byLength.get(length) ?? []), word]);
  }
  const lengths = slotLengths(spec, rng);

  let best: Puzzle | null = null;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const attemptRng = seededRng(seed + attempt + 1);
    const slots = lengths.map((target) => {
      // Preferred length first, then the nearest others.
      const others = [...byLength.keys()].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
      return others.flatMap((length) => shuffle(byLength.get(length)!, attemptRng));
    });
    const puzzle = generatePuzzle({ slots, size: spec.size, rng: attemptRng });
    const complete = puzzle.placements.length === spec.wordCount;
    // A second copy made by the filler letters would look right but not count.
    if (complete && puzzle.placements.every((p) => countOccurrences(puzzle.grid, p.word) === 1)) return puzzle;
    if (!best || puzzle.placements.length > best.placements.length) best = puzzle;
  }
  if (!best || best.placements.length === 0) throw new Error('No words available');
  return best;
}
