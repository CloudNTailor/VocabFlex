import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { GEM_HINT_COST, HINTS_PER_ATTEMPT, hintButtonLook, HintOffer } from '../game/hints';
import { BUTTON_DISABLED, BUTTONS, CIRCLE_BUTTON, colors, GEM } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Gem } from './Gem';
import { Icon } from './Icons';
import { useReduceMotion } from './useReduceMotion';

const SIZE = 46;
/** The balance pill hides this much of the circle, so the meter fills what is above it. */
const PILL_COVERS = 8;
/** Any gems at all show at least this much of the meter. */
const MIN_FILL = 6;
const DRAIN_MS = 450;
const RISE_MS = 350;

/** Counts towards `target` over `ms`. */
function useCountTo(target: number, ms: number) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = Date.now();
    const begin = from.current;
    if (begin === target) return;
    const id = setInterval(() => {
      const u = ms ? Math.min(1, (Date.now() - start) / ms) : 1;
      from.current = Math.round(begin + (target - begin) * u);
      setValue(from.current);
      if (u === 1) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [target, ms]);
  return value;
}

interface Props {
  offer: HintOffer;
  /** Gems as the button should show them now (gems still in flight are left out). */
  balance: number;
  adReady: boolean;
  /** Changes each time gems land. */
  bump: number;
  onPress: () => void;
}

/** The round hint button, filling up with gems towards the next paid hint. */
export const HintButton = forwardRef<View, Props>(function HintButton({ offer, balance, adReady, bump, onPress }, ref) {
  const off = offer === 'off';
  const { fill, ready, badge } = hintButtonLook({ offer, balance, adReady });
  const reduce = useReduceMotion();
  const height = balance > 0 ? PILL_COVERS + Math.max(MIN_FILL, fill * (SIZE - PILL_COVERS)) : 0;
  const level = useRef(new Animated.Value(height)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(1)).current;
  const previous = useRef(balance);
  const count = useCountTo(balance, reduce ? 0 : balance < previous.current ? DRAIN_MS : RISE_MS);

  useEffect(() => {
    const before = previous.current;
    previous.current = balance;
    if (reduce) {
      level.setValue(height);
      if (balance === before) return;
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      return;
    }
    Animated.timing(level, { toValue: height, duration: balance < before ? DRAIN_MS : RISE_MS, useNativeDriver: false }).start();
    // One ring, the moment a paid hint comes within reach.
    if (before < GEM_HINT_COST && balance >= GEM_HINT_COST) {
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    }
  }, [balance, height, reduce, level, fade, ring]);

  useEffect(() => {
    if (!bump || reduce) return;
    const step = (toValue: number) => Animated.timing(scale, { toValue, duration: 110, useNativeDriver: true });
    Animated.sequence([step(1.18), step(1)]).start();
  }, [bump, reduce, scale]);

  const free = offer === 'free' ? HINTS_PER_ATTEMPT : 0;
  const label = `Hint, ${offer === 'free' ? `${free} free` : off ? 'no words left' : 'open options'}, ${balance} gems`;

  return (
    <Animated.View ref={ref} collapsable={false} style={{ transform: [{ scale }] }}>
      <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} style={styles.button}>
        {({ pressed }) => (
          <>
            {!off && <View style={[styles.edge, ready && { backgroundColor: GEM.outline }]} />}
            <View
              style={[
                styles.face,
                off
                  ? { backgroundColor: BUTTON_DISABLED.fill }
                  : { backgroundColor: pressed ? CIRCLE_BUTTON.pressed : CIRCLE_BUTTON.fill, transform: [{ translateY: pressed ? 2 : 0 }] },
              ]}
            >
              <Animated.View style={[styles.meter, { opacity: fade, height: level }]}>
                <Animated.View style={[styles.meterFill, off ? { backgroundColor: GEM.spentFill } : styles.meterLive]} />
              </Animated.View>
              <View
                style={[
                  styles.rim,
                  off ? { borderColor: 'transparent' } : ready ? { borderColor: GEM.fill, borderWidth: 3 } : { borderColor: CIRCLE_BUTTON.rim },
                ]}
              />
              {/* In a View of its own: on web a bare SVG paints under the meter. */}
              <View>
                <Icon name="bulb" size={22} color={off ? CIRCLE_BUTTON.disabledInk : CIRCLE_BUTTON.ink} />
              </View>
            </View>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ring,
                { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] },
              ]}
            />
            {balance > 0 && (
              <View style={styles.pillRow} pointerEvents="none">
                <View style={styles.pill}>
                  {count >= GEM_HINT_COST && <Gem size={10} />}
                  <Text allowFontScaling={false} style={styles.pillText}>
                    {count >= GEM_HINT_COST ? count : `${count}/${GEM_HINT_COST}`}
                  </Text>
                </View>
              </View>
            )}
            {badge === 'free' && <Text style={[styles.badge, styles.freeBadge]}>{free}</Text>}
            {badge === 'gem' && (
              <View style={[styles.badge, styles.gemBadge]}>
                <Gem size={13} />
              </View>
            )}
            {badge === 'ad' && (
              <View style={[styles.badge, styles.adBadge]}>
                <Icon name="play" size={10} color={BUTTONS.ad.ink} />
              </View>
            )}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
});

const circle = { position: 'absolute', left: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2 } as const;

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE + 3 },
  edge: { ...circle, top: 3, backgroundColor: CIRCLE_BUTTON.edge },
  face: { ...circle, top: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  meter: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  meterFill: { flex: 1 },
  meterLive: { backgroundColor: GEM.meter, borderTopWidth: 2, borderTopColor: GEM.fill },
  rim: { ...circle, top: 0, borderWidth: 2 },
  ring: { ...circle, top: 0, borderWidth: 3, borderColor: GEM.fill },
  pillRow: { position: 'absolute', left: -12, right: -12, bottom: -6 + 3, alignItems: 'center' },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 40, height: 14, paddingHorizontal: 4,
    borderRadius: 7, backgroundColor: colors.white, borderWidth: 1, borderColor: CIRCLE_BUTTON.rim,
  },
  pillText: { fontFamily: fonts.heavy, fontSize: 11, lineHeight: 12, color: colors.navy, fontVariant: ['tabular-nums'] },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, overflow: 'hidden' },
  freeBadge: { fontFamily: fonts.heavy, fontSize: 12, lineHeight: 20, textAlign: 'center', backgroundColor: CIRCLE_BUTTON.badge, color: CIRCLE_BUTTON.badgeInk },
  gemBadge: {
    top: -7, right: -7, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: GEM.fill,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  adBadge: { backgroundColor: BUTTONS.ad.fill, alignItems: 'center', justifyContent: 'center' },
});
