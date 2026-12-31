import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { failAttempt, reviveAttempt, startAttempt, winAttempt } from '../game/attempt';
import { addHeart, HeartsState, syncHearts } from '../game/hearts';
import { completeLevel, LanguageProgress, progressFor, resetLanguage } from '../game/progress';
import { SavedState, Settings, STORAGE_KEYS, TipId, write } from '../game/storage';

interface GameStateValue {
  settings: Settings;
  updateSettings: (changes: Partial<Settings>) => void;
  /** Progress in the selected language. */
  progress: LanguageProgress;
  completeLevel: (level: number, seconds: number) => { newBest: boolean; advanced: boolean };
  resetProgress: () => void;
  hearts: HeartsState;
  /** Marks a heart as at risk; false if there was none. */
  startAttempt: () => boolean;
  winAttempt: () => void;
  /** Takes the heart of the try in progress. */
  failAttempt: () => void;
  /** Gives it back for a try that goes on after failing. */
  reviveAttempt: () => void;
  addHeart: () => void;
  seenTips: TipId[];
  dismissTip: (tip: TipId) => void;
  resetTips: () => void;
}

const GameStateContext = createContext<GameStateValue | null>(null);

/** How often the latest-seen clock time is saved while nothing else changes. */
const CLOCK_SAVE_MS = 30_000;

/** `initial` is read from storage during the app's loading steps. */
export function GameStateProvider({ initial, children }: { initial: SavedState; children: React.ReactNode }) {
  const [state, setState] = useState(initial);
  // Source of truth, so several updates in one tick build on each other.
  const latest = useRef(initial);
  const clockSavedAt = useRef(0);

  const commit = useCallback(<K extends keyof SavedState>(key: K, value: SavedState[K]) => {
    latest.current = { ...latest.current, [key]: value };
    setState(latest.current);
    write(STORAGE_KEYS[key], value);
  }, []);

  /** Refills due hearts. Re-renders only when the count or timer actually changes. */
  const tick = useCallback(
    (forceSave = false) => {
      const before = latest.current.hearts;
      const now = Date.now();
      const next = syncHearts(before, now);
      latest.current = { ...latest.current, hearts: next };
      const changed = next.hearts !== before.hearts || next.anchor !== before.anchor;
      if (changed) setState(latest.current);
      if (changed || forceSave || Math.abs(now - clockSavedAt.current) >= CLOCK_SAVE_MS) {
        clockSavedAt.current = now;
        write(STORAGE_KEYS.hearts, next);
      }
    },
    [],
  );

  useEffect(() => {
    const id = setInterval(tick, 1000);
    const subscription = AppState.addEventListener('change', () => tick(true));
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [tick]);

  const value = useMemo<GameStateValue>(() => {
    const current = () => latest.current;
    return {
      settings: state.settings,
      updateSettings: (changes) => commit('settings', { ...current().settings, ...changes }),
      progress: progressFor(state.progress, state.settings.language),
      completeLevel: (level, seconds) => {
        const result = completeLevel(current().progress, current().settings.language, level, seconds);
        commit('progress', result.progress);
        return result;
      },
      resetProgress: () => commit('progress', resetLanguage(current().progress, current().settings.language)),
      hearts: state.hearts,
      startAttempt: () => {
        const { hearts, held } = startAttempt(current().hearts, Date.now());
        commit('hearts', hearts);
        return held;
      },
      winAttempt: () => commit('hearts', winAttempt(current().hearts, Date.now())),
      failAttempt: () => commit('hearts', failAttempt(current().hearts, Date.now())),
      reviveAttempt: () => commit('hearts', reviveAttempt(current().hearts, Date.now())),
      addHeart: () => commit('hearts', addHeart(current().hearts, Date.now())),
      seenTips: state.tips,
      dismissTip: (tip) => commit('tips', [...new Set([...current().tips, tip])]),
      resetTips: () => commit('tips', []),
    };
  }, [state, commit]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState(): GameStateValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) throw new Error('useGameState must be used inside GameStateProvider');
  return ctx;
}
