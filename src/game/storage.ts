import AsyncStorage from '@react-native-async-storage/async-storage';
import { PENCIL_COLORS } from '../theme/colors';
import { DEFAULT_LANGUAGE, LanguageCode, isLanguageCode } from '../db/languages';
import { GemState, sanitizeGems } from './gems';
import { HeartsState, sanitizeHearts } from './hearts';
import { Progress, sanitizeProgress } from './progress';

export const STORAGE_KEYS = {
  settings: 'vocabflex.settings.v2',
  progress: 'vocabflex.progress.v1',
  hearts: 'vocabflex.hearts.v1',
  tips: 'vocabflex.tips.v1',
  gems: 'vocabflex.gems.v1',
} as const;

export interface Settings {
  language: LanguageCode;
  keepAwake: boolean;
  /** Colour of the drag selection. */
  pencilColor: string;
  roundedPencil: boolean;
  sound: boolean;
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  language: DEFAULT_LANGUAGE,
  keepAwake: false,
  pencilColor: PENCIL_COLORS[0],
  roundedPencil: true,
  sound: true,
  haptics: true,
};

export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Partial<Settings>;
  const d = DEFAULT_SETTINGS;
  const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  return {
    language: isLanguageCode(r.language) ? r.language : d.language,
    keepAwake: bool(r.keepAwake, d.keepAwake),
    // A colour no longer on offer (a retired one) falls back to the default.
    pencilColor: PENCIL_COLORS.find((c) => c === r.pencilColor) ?? d.pencilColor,
    roundedPencil: bool(r.roundedPencil, d.roundedPencil),
    sound: bool(r.sound, d.sound),
    haptics: bool(r.haptics, d.haptics),
  };
}

/** One-time explanations the player has ticked "don't show again" on. */
export type TipId = 'hearts' | 'lengths' | 'revive' | 'hints' | 'bonus';

/** Missing or corrupt data reads as null; storage problems never interrupt play. */
async function read(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function write(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export interface SavedState {
  settings: Settings;
  progress: Progress;
  hearts: HeartsState;
  tips: TipId[];
  gems: GemState;
}

export async function loadState(now: number): Promise<SavedState> {
  const [settings, progress, hearts, tips, gems] = await Promise.all(
    [STORAGE_KEYS.settings, STORAGE_KEYS.progress, STORAGE_KEYS.hearts, STORAGE_KEYS.tips, STORAGE_KEYS.gems].map(read),
  );
  return {
    settings: sanitizeSettings(settings),
    progress: sanitizeProgress(progress),
    hearts: sanitizeHearts(hearts, now),
    tips: Array.isArray(tips) ? (tips as TipId[]) : [],
    gems: sanitizeGems(gems),
  };
}

/** m:ss */
export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}
