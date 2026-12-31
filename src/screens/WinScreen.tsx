import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Character } from '../components/character';
import { Icon } from '../components/Icons';
import { Button } from '../components/ui';
import { useBackHandler } from '../components/useBackHandler';
import { formatTime } from '../game/storage';
import { seededRng } from '../game/rng';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import type { WinResult } from './GameScreen';

interface Props {
  result: WinResult;
  onNext: () => void;
  onMap: () => void;
}

const CONFETTI_COLORS = ['#FF7A7A', '#F4B942', '#97D8C4', colors.accent, '#4059AD'];
const rng = seededRng(3);
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${3 + rng() * 92}%` as const,
  top: 8 + rng() * 190,
  backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  transform: [{ rotate: `${Math.round(rng() * 180)}deg` }],
}));

/** Counts from zero up to `target`. */
function useCountUp(target: number, ms = 700) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const u = Math.min(1, (Date.now() - start) / ms);
      setValue(Math.round(target * u));
      if (u === 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [target, ms]);
  return value;
}

export function WinScreen({ result, onNext, onMap }: Props) {
  const seconds = useCountUp(result.seconds);
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const step = (toValue: number, duration: number) => Animated.timing(hop, { toValue, duration, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(-14, 440), step(0, 660)]));
    loop.start();
    return () => loop.stop();
  }, [hop]);
  useBackHandler(() => {
    onMap();
    return true;
  });

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {CONFETTI.map((piece, i) => (
          <View key={i} pointerEvents="none" style={[styles.confetti, piece]} />
        ))}
        <View style={styles.stage}>
          <View style={styles.ground} />
          <Animated.View style={{ marginBottom: 22, transform: [{ translateY: hop }] }}>
            <Character pose="win" width={100} />
          </Animated.View>
          <View style={styles.tick}>
            <Icon name="check" size={24} color={colors.white} />
          </View>
        </View>
        <Text style={styles.title}>Level {result.level} complete!</Text>
        <View style={styles.card}>
          <Stat label="TIME" value={formatTime(seconds)} />
          {result.timeLeft !== null && (
            <>
              <View style={styles.separator} />
              <Stat label="TIME LEFT" value={formatTime(result.timeLeft)} color={colors.ink} />
            </>
          )}
          {result.newBest && <Text style={styles.best}>New best!</Text>}
        </View>
        <View style={styles.buttons}>
          <Button label="Next level" icon="play" onPress={onNext} />
          <Button variant="secondary" label="Map" onPress={onMap} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, width: '100%', maxWidth: 460, alignSelf: 'center', alignItems: 'center', padding: 24, gap: 18 },
  confetti: { position: 'absolute', width: 10, height: 14, borderRadius: 3 },
  stage: {
    width: 188, height: 188, borderRadius: 94, backgroundColor: colors.white, borderWidth: 8, borderColor: colors.mint,
    alignItems: 'center', justifyContent: 'flex-end', marginTop: 12,
  },
  ground: { position: 'absolute', left: 24, right: 24, bottom: 16, height: 32, borderRadius: 16, backgroundColor: colors.grass },
  tick: { position: 'absolute', top: -6, right: -6, width: 46, height: 46, borderRadius: 23, backgroundColor: '#2E9E6B', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.navy, textAlign: 'center' },
  card: { alignSelf: 'stretch', flexDirection: 'row', backgroundColor: colors.white, borderRadius: 20, paddingVertical: 14 },
  separator: { width: 2, backgroundColor: colors.divider },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { fontFamily: fonts.heavy, fontSize: 13, letterSpacing: 1, color: colors.muted },
  statValue: { fontFamily: fonts.display, fontSize: 30, color: colors.navy, fontVariant: ['tabular-nums'] },
  best: {
    position: 'absolute', top: -12, right: 14, fontFamily: fonts.heavy, fontSize: 13, color: colors.navy,
    backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, overflow: 'hidden',
  },
  buttons: { alignSelf: 'stretch', marginTop: 'auto', gap: 12 },
});
