import type { SQLiteDatabase } from 'expo-sqlite';
import type { LanguageCode } from './languages';

/** How rare a word may be: 1 = common, 2 = uncommon, 3 = rare. */
export type Tier = 1 | 2 | 3;

export interface WordFilter {
  /** Highest tier to include. */
  maxTier: Tier;
  /** A key from data/themes.csv; all words when absent. */
  theme?: string;
}

/** The word at `index` among the matching words of `length`, in code point order. */
export interface WordPick {
  length: number;
  index: number;
}

/**
 * Async source of puzzle words; the only thing the game needs from storage.
 * Words are addressed by length and alphabetical position, never by row id, so
 * any backend holding the same list produces the same puzzles.
 */
export interface WordSource {
  countByLength(language: LanguageCode, minLength: number, maxLength: number, filter: WordFilter): Promise<Record<number, number>>;
  /** Upper-case words, in the order of `picks`. */
  wordsAt(language: LanguageCode, picks: WordPick[], filter: WordFilter): Promise<string[]>;
  /** Whether an upper-case word is on the accept list (bonus words). */
  isAccepted(language: LanguageCode, word: string): Promise<boolean>;
}

/** FROM and WHERE for the words matching a language, filter and length range. */
function matching(language: LanguageCode, { maxTier, theme }: WordFilter, minLength: number, maxLength: number) {
  const from = theme
    ? 'word_theme t JOIN word w ON w.language = t.language AND w.length = t.length AND w.word = t.word'
    : 'word w';
  const where = `w.language = ? AND w.length BETWEEN ? AND ? AND w.tier <= ?${theme ? ' AND t.theme = ?' : ''}`;
  const params: (string | number)[] = [language, minLength, maxLength, maxTier, ...(theme ? [theme] : [])];
  return { sql: `FROM ${from} WHERE ${where}`, params };
}

/**
 * Native word source backed by the bundled SQLite database. Replace this (and
 * the load step that opens it) to move to a hosted database.
 */
export function sqliteWordSource(db: SQLiteDatabase): WordSource {
  return {
    async isAccepted(language, word) {
      // A primary key lookup, quick enough to run on swipe release.
      return !!(await db.getFirstAsync('SELECT 1 FROM accept_word WHERE language = ? AND word = ?', [language, word]));
    },

    async countByLength(language, minLength, maxLength, filter) {
      const { sql, params } = matching(language, filter, minLength, maxLength);
      const rows = await db.getAllAsync<{ n: number; c: number }>(
        `SELECT w.length AS n, COUNT(*) AS c ${sql} GROUP BY w.length`,
        params,
      );
      return Object.fromEntries(rows.map((r) => [r.n, r.c]));
    },

    async wordsAt(language, picks, filter) {
      if (picks.length === 0) return [];
      const lengths = picks.map((p) => p.length);
      const { sql, params } = matching(language, filter, Math.min(...lengths), Math.max(...lengths));
      // One sorted pass for all picks: much cheaper than a query per word.
      const rows = await db.getAllAsync<{ word: string; n: number; i: number }>(
        `SELECT word, n, i FROM (
           SELECT w.word AS word, w.length AS n,
                  ROW_NUMBER() OVER (PARTITION BY w.length ORDER BY w.word) - 1 AS i
           ${sql}
         )
         WHERE (n, i) IN (VALUES ${picks.map(() => '(?, ?)').join(', ')})`,
        [...params, ...picks.flatMap((p) => [p.length, p.index])],
      );
      const found = new Map(rows.map((r) => [`${r.n}:${r.i}`, r.word]));
      return picks.flatMap((p) => found.get(`${p.length}:${p.index}`) ?? []);
    },
  };
}

/** One language's words as written to web-words.json. */
export interface WordList {
  /** Common, uncommon and rare words. */
  tiers: string[][];
  themes: Record<string, string[]>;
}

/** In-memory word source with the same ordering as the SQLite one (web build and tests). */
export function listWordSource(
  lists: Partial<Record<LanguageCode, WordList>>,
  accept: Partial<Record<LanguageCode, string[]>> = {},
): WordSource {
  const accepted = new Map<LanguageCode, Set<string>>();
  const byLength = (language: LanguageCode, { maxTier, theme }: WordFilter) => {
    const list = lists[language];
    const themed = theme ? new Set(list?.themes[theme]) : null;
    const groups = new Map<number, string[]>();
    for (const word of list?.tiers.slice(0, maxTier).flat() ?? []) {
      if (themed && !themed.has(word)) continue;
      const length = Array.from(word).length;
      if (!groups.has(length)) groups.set(length, []);
      groups.get(length)!.push(word);
    }
    for (const words of groups.values()) words.sort();
    return groups;
  };

  return {
    async isAccepted(language, word) {
      let set = accepted.get(language);
      if (!set) accepted.set(language, (set = new Set(accept[language])));
      return set.has(word);
    },
    async countByLength(language, minLength, maxLength, filter) {
      const counts: Record<number, number> = {};
      for (const [length, words] of byLength(language, filter)) {
        if (length >= minLength && length <= maxLength) counts[length] = words.length;
      }
      return counts;
    },
    async wordsAt(language, picks, filter) {
      const groups = byLength(language, filter);
      return picks.flatMap((p) => groups.get(p.length)?.[p.index] ?? []);
    },
  };
}
