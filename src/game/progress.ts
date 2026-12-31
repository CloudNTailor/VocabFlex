import { isLanguageCode, LanguageCode } from '../db/languages';

/** Deliberately only level numbers and times: nothing derived from the database. */
export interface LanguageProgress {
  /** The next level to beat. Every level below it has been completed. */
  current: number;
  /** Best winning time in seconds, by level number. */
  best: Record<number, number>;
}

export type Progress = Partial<Record<LanguageCode, LanguageProgress>>;

export const progressFor = (progress: Progress, language: LanguageCode): LanguageProgress =>
  progress[language] ?? { current: 1, best: {} };

export interface Completion {
  progress: Progress;
  /** Beat an earlier time for this level. */
  newBest: boolean;
  /** The win opened a new level. */
  advanced: boolean;
}

export function completeLevel(progress: Progress, language: LanguageCode, level: number, seconds: number): Completion {
  const before = progressFor(progress, language);
  const previous = before.best[level];
  const advanced = level === before.current;
  return {
    progress: {
      ...progress,
      [language]: {
        current: advanced ? level + 1 : before.current,
        best: { ...before.best, [level]: previous === undefined ? seconds : Math.min(previous, seconds) },
      },
    },
    newBest: previous !== undefined && seconds < previous,
    advanced,
  };
}

export function resetLanguage(progress: Progress, language: LanguageCode): Progress {
  const next = { ...progress };
  delete next[language];
  return next;
}

export function sanitizeProgress(raw: unknown): Progress {
  const out: Progress = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [language, value] of Object.entries(raw)) {
    const v = value as Partial<LanguageProgress> | null;
    if (!isLanguageCode(language) || !v || !Number.isInteger(v.current) || v.current! < 1) continue;
    const best: Record<number, number> = {};
    for (const [level, seconds] of Object.entries(v.best ?? {})) {
      if (Number.isInteger(Number(level)) && typeof seconds === 'number' && seconds >= 0) best[Number(level)] = seconds;
    }
    out[language] = { current: v.current!, best };
  }
  return out;
}
