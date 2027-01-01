/**
 * Gems and the bonus words that earn them, as pure functions. Gems buy hints and
 * nothing else. Balance and found lists are one value, saved together, so a kill
 * can't keep one without the other. Resetting progress does not touch it.
 */
import { isLanguageCode, LanguageCode } from '../db/languages';

export const GEMS_PER_BONUS = 5;
/** Bonus words on each level that pay; later ones are only listed. */
export const PAID_BONUS_PER_LEVEL = 5;

export interface LevelBonus {
  /** Upper-case words, in the order found. */
  found: string[];
  /** How many of them have paid. */
  paid: number;
  /** The level has been won, so it never pays again. */
  completed: boolean;
}

export interface GemState {
  /** Shared by all languages. */
  balance: number;
  levels: Partial<Record<LanguageCode, Record<number, LevelBonus>>>;
}

export const NO_GEMS: GemState = { balance: 0, levels: {} };

export const levelBonus = (state: GemState, language: LanguageCode, level: number): LevelBonus =>
  state.levels[language]?.[level] ?? { found: [], paid: 0, completed: false };

const withLevel = (state: GemState, language: LanguageCode, level: number, bonus: LevelBonus): GemState => ({
  ...state,
  levels: { ...state.levels, [language]: { ...state.levels[language], [level]: bonus } },
});

export interface BonusResult {
  state: GemState;
  outcome: 'paid' | 'unpaid' | 'duplicate';
  /** Gems earned by this find. */
  gems: number;
}

/**
 * Records a bonus word. `completedBefore` says the level was already won, for
 * wins that this record doesn't know about.
 */
export function recordBonus(state: GemState, language: LanguageCode, level: number, word: string, completedBefore = false): BonusResult {
  const before = levelBonus(state, language, level);
  if (before.found.includes(word)) return { state, outcome: 'duplicate', gems: 0 };

  const completed = before.completed || completedBefore;
  const pays = !completed && before.paid < PAID_BONUS_PER_LEVEL;
  const gems = pays ? GEMS_PER_BONUS : 0;
  const next = withLevel(state, language, level, { found: [...before.found, word], paid: before.paid + (pays ? 1 : 0), completed });
  return { state: { ...next, balance: state.balance + gems }, outcome: pays ? 'paid' : 'unpaid', gems };
}

/** Whether any bonus word was ever found, on any level. */
export const hasFoundBonus = (state: GemState): boolean =>
  Object.values(state.levels).some((byLevel) => Object.values(byLevel ?? {}).some((bonus) => bonus.found.length > 0));

/** Closes levels to further pay, on a win or before progress is forgotten. */
export function completeBonusLevels(state: GemState, language: LanguageCode, levels: number[]): GemState {
  return levels.reduce((next, level) => {
    const bonus = levelBonus(next, language, level);
    return bonus.completed ? next : withLevel(next, language, level, { ...bonus, completed: true });
  }, state);
}

/** Null when the balance doesn't cover the cost. */
export const spendGems = (state: GemState, cost: number): GemState | null =>
  state.balance >= cost ? { ...state, balance: state.balance - cost } : null;

/** Restores saved gems, dropping anything unusable. */
export function sanitizeGems(raw: unknown): GemState {
  const r = raw as Partial<GemState> | null;
  const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : 0);
  const levels: GemState['levels'] = {};
  for (const [language, byLevel] of Object.entries(r?.levels ?? {})) {
    if (!isLanguageCode(language) || !byLevel) continue;
    const out: Record<number, LevelBonus> = {};
    for (const [level, value] of Object.entries(byLevel)) {
      const v = value as Partial<LevelBonus> | null;
      if (!(Number(level) >= 1) || !v) continue;
      const found = Array.isArray(v.found) ? [...new Set(v.found.filter((w) => typeof w === 'string'))] : [];
      out[Number(level)] = { found, paid: Math.min(count(v.paid), PAID_BONUS_PER_LEVEL), completed: v.completed === true };
    }
    levels[language] = out;
  }
  return { balance: count(r?.balance), levels };
}
