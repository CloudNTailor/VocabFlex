import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, AppState, LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ads, useAdReady } from '../ads/adService';
import { watchForReward } from '../ads/reward';
import { BonusChip } from '../components/BonusChip';
import { BonusList } from '../components/BonusList';
import { BonusReaction, Reaction, reactionText } from '../components/BonusReaction';
import { Gem } from '../components/Gem';
import { HintButton } from '../components/HintButton';
import { HintPrompt } from '../components/HintPrompt';
import { Heart } from '../components/Icons';
import { InfoTip } from '../components/InfoTip';
import { LoseSheet } from '../components/LoseSheet';
import { OutOfHeartsDialog } from '../components/OutOfHeartsDialog';
import { Button, CircleButton, Overlay } from '../components/ui';
import { useBackHandler } from '../components/useBackHandler';
import { FoundWord, WordGrid } from '../components/WordGrid';
import { Tally, WordList } from '../components/WordList';
import { useWordSource } from '../db/wordDatabase';
import { bonusCandidate } from '../game/bonus';
import { bonusFeedback, feedback } from '../game/feedback';
import { BonusResult, hasFoundBonus, levelBonus } from '../game/gems';
import { createHintPurchase, hintChoices, hintOffer, pickHint } from '../game/hints';
import { buildLevelPuzzle } from '../game/levelPuzzle';
import { costsHeart, FIRST_LENGTHS_LEVEL, FIRST_TIMED_LEVEL, levelSpec } from '../game/levels';
import { clockRuns, createPlayClock } from '../game/playClock';
import { matchPlacement } from '../game/selection';
import { formatTime, TipId } from '../game/storage';
import { Cell, Puzzle } from '../game/types';
import { useGameState } from '../state/GameState';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export interface WinResult {
  level: number;
  seconds: number;
  /** Seconds left on the countdown, or null on untimed levels. */
  timeLeft: number | null;
  newBest: boolean;
  advanced: boolean;
}

interface Props {
  level: number;
  onExit: () => void;
  onWin: (result: WinResult) => void;
}

const KEEP_AWAKE_TAG = 'vocabflex-game';
const REVIVE_MS = 20_000;
const LOW_TIME_MS = 10_000;
/** From letting go of a paid bonus word to its gems reaching the hint button. */
const GEMS_LAND_MS = 650;
const BONUS_TIP_MS = 900;

export function GameScreen({ level, onExit, onWin }: Props) {
  const spec = levelSpec(level);
  const risky = costsHeart(level);
  const getWords = useWordSource();
  const game = useGameState();
  const { settings, hearts, seenTips } = game;
  const adReady = useAdReady();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [found, setFound] = useState<FoundWord[]>([]);
  const [paused, setPaused] = useState(false);
  const [lost, setLost] = useState(false);
  const [revived, setRevived] = useState(false);
  const [watching, setWatching] = useState(false);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // Explanation shown before the clock starts, the first time a mechanic appears.
  const [introTip, setIntroTip] = useState<TipId | null>(() => {
    if (level === FIRST_TIMED_LEVEL && !seenTips.includes('hearts')) return 'hearts';
    if (level === FIRST_LENGTHS_LEVEL && !seenTips.includes('lengths')) return 'lengths';
    return seenTips.includes('hints') ? null : 'hints';
  });
  const [reviveTip, setReviveTip] = useState(false);
  const [hinted, setHinted] = useState<number[]>([]);
  const [leaving, setLeaving] = useState(false);
  /** The paid hint prompt: open, playing its ad, or fading out after a purchase. */
  const [prompt, setPrompt] = useState<'open' | 'watching' | 'closing' | null>(null);
  const [videoHints, setVideoHints] = useState(0);
  const purchase = useRef(createHintPurchase());
  /** A bought hint whose ring waits for the gems to drain. */
  const [revealing, setRevealing] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const reactions = useRef(0);
  /** Gems saved but not yet shown on the button (negative while a spend drains). */
  const [unshown, setUnshown] = useState(0);
  const [hintBump, setHintBump] = useState(0);
  const [chipBump, setChipBump] = useState(0);
  /** The clock stops at once for the first bonus word; its tip follows the gems. */
  const [tipPending, setTipPending] = useState(false);
  const bonusTipDue = useRef(!seenTips.includes('bonus'));
  const hintButton = useRef<View>(null);
  const chip = useRef<View>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = (ms: number, run: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  /** The try that has started, and whether it has a heart at risk. */
  const charged = useRef({ attempt: -1, held: false });

  const [clock] = useState(createPlayClock);
  /** An ad we asked for is on screen; it may send the app to the background. */
  const adOpen = useRef(false);
  const finished = useRef(false);

  const limit = spec.timeLimit === null ? null : spec.timeLimit * 1000 + (revived ? REVIVE_MS : 0);
  const running = clockRuns({
    boardReady: puzzle !== null,
    paused,
    lost,
    tip: introTip !== null || tipPending,
    covered: prompt !== null || listOpen,
    finished: finished.current,
  });
  const played = () => clock.elapsed(performance.now());

  const load = useCallback(async () => {
    setError(null);
    try {
      // Let the spinner paint before the (synchronous) packing work starts.
      await new Promise((resolve) => setTimeout(resolve, 0));
      setPuzzle(await buildLevelPuzzle(getWords, settings.language, level));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [getWords, settings.language, level]);

  useEffect(() => {
    load();
  }, [load]);

  // As soon as the board can be seen, the try has started and its heart is at risk.
  useEffect(() => {
    if (!puzzle || charged.current.attempt === attempt) return;
    charged.current = { attempt, held: risky && game.startAttempt() };
    // `game` changes on every heart tick; the ref keeps this to once per try.
  }, [puzzle, attempt, game, risky]);

  const timeUp = () => {
    if (finished.current) return;
    finished.current = true;
    clock.set(limit!);
    setElapsed(limit!);
    setLost(true);
    game.failAttempt();
    feedback('lose', settings);
    if (!seenTips.includes('revive') && adReady && !revived) setReviveTip(true);
  };
  const timeUpRef = useRef(timeUp);
  timeUpRef.current = timeUp;

  useEffect(() => {
    if (!running) return;
    clock.start(performance.now());
    const id = setInterval(() => {
      const ms = played();
      if (limit !== null && ms >= limit) timeUpRef.current();
      else setElapsed(ms);
    }, 200);
    return () => {
      clearInterval(id);
      clock.stop(performance.now());
    };
    // `played` reads the clock and `timeUpRef` only.
  }, [running, limit, attempt]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && !adOpen.current) setPaused(true);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!settings.keepAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [settings.keepAwake]);

  const askToLeave = () => {
    // Paused underneath, so the question can't be used to keep searching.
    setPaused(true);
    setLeaving(true);
  };

  useBackHandler(() => {
    if (introTip) closeIntroTip(false);
    else if (watching || prompt) return true;
    else if (lost || !puzzle) onExit();
    else askToLeave();
    return true;
  });

  /** The hints and bonus tips are shown once; the others until "don't show again". */
  function closeIntroTip(dontShow: boolean) {
    if (introTip && (dontShow || introTip === 'hints' || introTip === 'bonus')) game.dismissTip(introTip);
    setIntroTip(null);
  }

  /** The find is already saved; this is only how it is shown and heard. */
  const react = (word: string, { outcome, gems }: Omit<BonusResult, 'state'>) => {
    const next: Reaction = { id: ++reactions.current, word, outcome, gems };
    setReaction(next);
    AccessibilityInfo.announceForAccessibility(reactionText(next));
    bonusFeedback(outcome, settings);
    if (outcome !== 'paid') return;
    setUnshown((n) => n + gems);
    later(GEMS_LAND_MS, () => {
      setUnshown((n) => n - gems);
      setHintBump((n) => n + 1);
      bonusFeedback('land', settings);
    });
    if (bonusTipDue.current) {
      bonusTipDue.current = false;
      setTipPending(true);
      later(BONUS_TIP_MS, () => {
        setTipPending(false);
        setIntroTip('bonus');
      });
    }
  };

  const checkBonus = async (cells: Cell[]) => {
    const word = puzzle && bonusCandidate(puzzle, cells);
    if (!word) return;
    const accepted = await getWords.isAccepted(settings.language, word).catch(() => false);
    if (accepted) react(word, game.recordBonus(level, word));
  };

  const handleSelection = (cells: Cell[]) => {
    if (!puzzle || !running) return;
    const ms = played();
    // The word may be released in the gap before the timer notices time is up.
    if (limit !== null && ms >= limit) return timeUp();

    const index = matchPlacement(cells, puzzle.placements, found.map((f) => f.index));
    if (index < 0) return void checkBonus(cells);
    const next = [...found, { index }];
    setFound(next);
    if (next.length < puzzle.placements.length) return feedback('word', settings);

    finished.current = true;
    const seconds = Math.floor(ms / 1000);
    feedback('win', settings);
    const { newBest, advanced } = game.completeLevel(level, seconds);
    game.winAttempt();
    onWin({ level, seconds, timeLeft: limit === null ? null : Math.ceil((limit - ms) / 1000), newBest, advanced });
  };

  const playAd = async () => {
    adOpen.current = true;
    const rewarded = await watchForReward(() => ads.showRewarded());
    adOpen.current = false;
    // The ad can report back just before the app is in front again, so look a
    // moment later for a player who has really left.
    setTimeout(() => {
      if (AppState.currentState !== 'active') setPaused(true);
    }, 500);
    return rewarded;
  };

  const revive = async () => {
    setWatching(true);
    const rewarded = await playAd();
    setWatching(false);
    if (!rewarded) return;
    if (charged.current.held) game.reviveAttempt();
    // A pause picked up behind the lose sheet must not carry into the try.
    setPaused(false);
    finished.current = false;
    setRevived(true);
    setLost(false);
  };

  const retry = () => {
    if (hearts.hearts === 0) return setOutOfHearts(true);
    finished.current = false;
    clock.set(0);
    setPaused(false);
    setElapsed(0);
    setFound([]);
    setHinted([]);
    setVideoHints(0);
    setRevealing(null);
    setReaction(null);
    setRevived(false);
    setLost(false);
    setAttempt((n) => n + 1);
  };

  const quit = () => {
    game.failAttempt();
    onExit();
  };

  function keepPlaying() {
    setLeaving(false);
    setPaused(false);
  }

  // The board takes what the header and word list leave; after a loss it is measured.
  const column = Math.min(width, 560);
  const [lostArea, setLostArea] = useState(0);
  const boardSize = lost
    ? Math.min(column - 16, 520, lostArea || column - 16)
    : Math.min(column - 16, 520, Math.max(260, height - insets.top - insets.bottom - 250));
  const measure = (e: LayoutChangeEvent) => setLostArea(Math.floor(Math.min(e.nativeEvent.layout.width, e.nativeEvent.layout.height)) - 8);

  const remaining = limit === null ? null : Math.max(0, limit - elapsed);
  const low = remaining !== null && remaining <= LOW_TIME_MS && puzzle !== null;
  const words = puzzle?.placements.map((p) => p.word) ?? [];
  const foundIndexes = found.map((f) => f.index);
  const activeHints = hinted.filter((i) => !foundIndexes.includes(i));
  const openWords = words.filter((_, i) => !foundIndexes.includes(i) && !hinted.includes(i)).length;
  const offer = hintOffer({ used: hinted.length, openWords });
  const balance = game.gems.balance;
  const choices = hintChoices({ openWords, balance, adReady, videoUsed: videoHints });
  const bonus = levelBonus(game.gems, settings.language, level);
  const completed = bonus.completed || level < game.progress.current;
  const ringed = activeHints.filter((i) => i !== revealing);

  const giveHint = () => {
    const index = pickHint(words.length, foundIndexes, hinted);
    if (index !== null) setHinted([...hinted, index]);
    return index;
  };

  const hint = () => {
    if (!running) return;
    if (offer === 'free') giveHint();
    else if (offer === 'choose') {
      purchase.current = createHintPurchase();
      setPrompt('open');
    }
  };

  const buyHint = () => {
    let cost = 0;
    const bought = purchase.current.buy({
      openWords,
      spend: (amount) => {
        cost = amount;
        return game.spendGems(amount);
      },
      give: () => setRevealing(giveHint()),
    });
    if (!bought) return;
    // The card closes, then the meter drains, then the ring appears.
    setUnshown((n) => n - cost);
    setPrompt('closing');
    later(150, () => {
      setPrompt(null);
      setUnshown((n) => n + cost);
    });
    later(600, () => setRevealing(null));
  };

  const watchForHint = async () => {
    setPrompt('watching');
    if (await playAd()) {
      giveHint();
      setVideoHints((n) => n + 1);
    }
    setPrompt(null);
  };

  const board = puzzle && (
    <View>
      <WordGrid
        key={attempt}
        puzzle={puzzle}
        found={found}
        // Nothing is shown on a lost board but what the player found.
        hints={lost ? undefined : ringed.map((i) => puzzle.placements[i].cells[0])}
        selectionColor={settings.pencilColor}
        rounded={settings.roundedPencil}
        size={boardSize}
        disabled={!running}
        onSelectionComplete={handleSelection}
        // A new drag takes the last find's bubble away.
        onSelectionStart={() => setReaction(null)}
      />
      {reaction && !lost && (
        <BonusReaction
          key={reaction.id}
          reaction={reaction}
          hintButton={hintButton}
          chip={chip}
          onChipReached={() => setChipBump((n) => n + 1)}
          onDone={() => setReaction(null)}
        />
      )}
      {low && !lost && <View pointerEvents="none" style={styles.lowRing} />}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.column, lost && styles.columnLost]}>
        {lost ? (
          <>
            {/* Keyed so it mounts fresh: on web a reused view never reports its layout. */}
            <View key="lost" style={styles.lostBoard} onLayout={measure}>{board}</View>
            <LoseSheet
              found={found.length}
              total={words.length}
              heartsLeft={hearts.hearts}
              canRevive={adReady && !revived}
              watching={watching}
              onRevive={revive}
              onRetry={retry}
              onMap={onExit}
            />
          </>
        ) : (
          <>
            <View style={styles.hud}>
              <View style={styles.side}>
                <View style={styles.hearts} accessibilityLabel={`${hearts.hearts} hearts`}>
                  <Heart size={24} />
                  <Text style={styles.heartCount}>{hearts.hearts}</Text>
                </View>
              </View>
              <View style={styles.middle}>
                <Text style={styles.levelLabel}>LEVEL {level}</Text>
                {remaining !== null ? (
                  <Clock low={low} label={formatTime(Math.ceil(remaining / 1000))} />
                ) : (
                  spec.showElapsed && <Clock label={formatTime(Math.floor(elapsed / 1000))} />
                )}
              </View>
              <View style={[styles.side, styles.actions]}>
                <HintButton ref={hintButton} offer={offer} balance={balance - unshown} adReady={choices.video} bump={hintBump} onPress={hint} />
                <CircleButton label="Pause" icon="pause" iconSize={20} onPress={() => setPaused(true)} />
              </View>
            </View>
            {limit !== null && (
              <View style={styles.track}>
                <View style={[styles.trackFill, { width: `${(remaining! / limit) * 100}%` }, low && { backgroundColor: colors.heartEdge }]} />
              </View>
            )}
            {error ? (
              <View style={styles.center}>
                <Text style={styles.error}>Could not load words: {error}</Text>
                <Button label="Try again" onPress={load} />
                <Button variant="secondary" label="Back to map" onPress={onExit} />
              </View>
            ) : !puzzle ? (
              <View style={styles.center}>
                <ActivityIndicator color={colors.accent} size="large" />
              </View>
            ) : (
              <>
                <View style={styles.boardWrap}>{board}</View>
                <View style={[styles.tallyRow, { width: boardSize }]}>
                  <Tally found={found.length} total={words.length} />
                  {hasFoundBonus(game.gems) && <BonusChip ref={chip} bump={chipBump} onPress={() => running && setListOpen(true)} />}
                </View>
                <WordList mode={spec.list} words={words} found={foundIndexes} hinted={ringed} language={settings.language} />
              </>
            )}
          </>
        )}
      </View>

      {/* Covers the grid completely, so pausing can't be used to keep searching. */}
      {paused && !lost && (
        <View style={styles.pause}>
          <Text style={styles.pauseTitle}>Paused</Text>
          <View style={styles.pauseButtons}>
            <Button label="Resume" icon="play" onPress={() => setPaused(false)} />
            {/* Before the board is up no heart is at risk, so there is nothing to lose. */}
            <Button variant={puzzle && risky ? 'costly' : 'secondary'} label="Quit to map" onPress={puzzle ? () => setLeaving(true) : onExit} />
            {puzzle && risky && <Text style={styles.pauseNote}>Leaving a level costs a heart.</Text>}
          </View>
        </View>
      )}
      {leaving && !lost && (
        <Overlay onDismiss={() => keepPlaying()}>
          <View style={styles.leave}>
            <Text style={styles.leaveTitle}>Leave level?</Text>
            <Text style={styles.leaveBody}>{risky ? "You'll lose a heart." : "This level won't be saved."}</Text>
            <Button label="Keep playing" onPress={keepPlaying} />
            <Button variant={risky ? 'costly' : 'secondary'} label="Leave" onPress={quit} />
          </View>
        </Overlay>
      )}
      {listOpen && !lost && <BonusList bonus={bonus} completed={completed} onClose={() => setListOpen(false)} />}
      {prompt && !lost && (
        <HintPrompt
          balance={balance}
          gems={choices.gems}
          video={choices.video}
          completed={completed}
          watching={prompt === 'watching'}
          closing={prompt === 'closing'}
          onBuy={buyHint}
          onWatch={watchForHint}
          onClose={() => setPrompt(null)}
        />
      )}
      {introTip && introTip !== 'bonus' && <InfoTip tip={introTip} onClose={closeIntroTip} />}
      {introTip === 'bonus' && (
        <View style={styles.cover}>
          <InfoTip
            tip="bonus"
            onClose={closeIntroTip}
            picture={
              <View style={styles.tipPicture} pointerEvents="none">
                <View style={styles.tipButton}>
                  <HintButton offer="choose" balance={balance} adReady={false} bump={0} onPress={() => {}} />
                </View>
                <View style={styles.tipGem}>
                  <Gem size={26} />
                </View>
              </View>
            }
          />
        </View>
      )}
      {reviveTip && lost && (
        <InfoTip
          tip="revive"
          onClose={(dontShow) => {
            if (dontShow) game.dismissTip('revive');
            setReviveTip(false);
          }}
        />
      )}
      {outOfHearts && <OutOfHeartsDialog onRefilled={() => setOutOfHearts(false)} onClose={onExit} />}
    </SafeAreaView>
  );
}

/** The countdown (or elapsed) readout; beats when time is nearly gone. */
function Clock({ label, low }: { label: string; low?: boolean }) {
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!low) return;
    const step = (toValue: number) => Animated.timing(beat, { toValue, duration: 500, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1.12), step(1)]));
    loop.start();
    return () => {
      loop.stop();
      beat.setValue(1);
    };
  }, [low, beat]);

  return (
    <Animated.Text style={[styles.clock, low && { color: colors.danger }, { transform: [{ scale: beat }] }]}>{label}</Animated.Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8, gap: 8 },
  columnLost: { paddingHorizontal: 0, paddingTop: 0, gap: 0 },
  hud: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  side: { width: 98 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  leave: { backgroundColor: colors.sheet, borderRadius: 24, padding: 22, gap: 12, alignItems: 'center' },
  tallyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 38, paddingHorizontal: 4 },
  tipPicture: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  tipGem: { position: 'absolute', top: 0, right: 0 },
  // The 46px button drawn at 64.
  tipButton: { width: 64, height: 68, alignItems: 'center', justifyContent: 'center', transform: [{ scale: 64 / 46 }] },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.background },
  leaveTitle: { fontFamily: fonts.display, fontSize: 26, color: colors.navy },
  leaveBody: { fontFamily: fonts.bold, fontSize: 16, color: colors.body, textAlign: 'center' },
  middle: { flex: 1, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: 999, paddingVertical: 6, paddingLeft: 10, paddingRight: 14 },
  heartCount: { fontFamily: fonts.display, fontSize: 19, color: colors.navy },
  levelLabel: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.muted },
  clock: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] },
  track: { alignSelf: 'stretch', marginHorizontal: 8, height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4, backgroundColor: colors.accent },
  // Above what follows it, so a bonus word can drift down into its chip.
  boardWrap: { marginTop: 10, zIndex: 5 },
  lostBoard: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', minHeight: 200 },
  lowRing: { position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderRadius: 27, borderWidth: 3, borderColor: 'rgba(224,72,90,0.7)' },
  center: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  error: { fontFamily: fonts.bold, color: colors.navy, textAlign: 'center' },
  pause: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 24 },
  pauseTitle: { fontFamily: fonts.display, fontSize: 36, color: colors.navy },
  pauseButtons: { width: '100%', maxWidth: 300, gap: 14 },
  pauseNote: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, textAlign: 'center' },
});
