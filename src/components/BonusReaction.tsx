import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { BonusResult } from '../game/gems';
import { colors, GEM } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Gem } from './Gem';
import { Icon } from './Icons';
import { useReduceMotion } from './useReduceMotion';

/** When the flying gems set off, and how they are spaced. */
const FLY_AT_MS = 200;
const FLY_MS = 450;
const FLY_GAP_MS = 60;
const STEPS = [0, 0.25, 0.5, 0.75, 1];

export interface Reaction {
  /** New for every find, so a repeat of the same word reacts again. */
  id: number;
  word: string;
  outcome: BonusResult['outcome'];
  gems: number;
}

export const reactionText = ({ word, outcome, gems }: Reaction) =>
  outcome === 'paid' ? `${word} +${gems}` : outcome === 'unpaid' ? `${word} added` : `${word} already found`;

type Offset = { x: number; y: number };

/** From the middle of `from` to the middle of `to`, or null if either isn't on screen. */
function offsetBetween(from: View | null, to: View | null, done: (offset: Offset | null) => void) {
  if (!from || !to) return done(null);
  from.measureInWindow((x1, y1, w1, h1) =>
    to.measureInWindow((x2, y2, w2, h2) => done({ x: x2 + w2 / 2 - x1 - w1 / 2, y: y2 + h2 / 2 - y1 - h1 / 2 })),
  );
}

/**
 * What the drag bubble turns into after a bonus word: paid gems fly to the hint
 * button, an unpaid word drifts into the Bonus chip, a repeat shakes its head.
 * Never takes touches.
 */
export function BonusReaction({ reaction, hintButton, chip, onChipReached, onDone }: {
  reaction: Reaction;
  hintButton: React.RefObject<View | null>;
  chip: React.RefObject<View | null>;
  onChipReached: () => void;
  onDone: () => void;
}) {
  const reduce = useReduceMotion();
  const bubble = useRef<View>(null);
  const pop = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const flights = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const [toButton, setToButton] = useState<Offset | null>(null);
  const [toChip, setToChip] = useState<Offset | null>(null);
  const { outcome } = reaction;
  const callbacks = useRef({ onChipReached, onDone });
  callbacks.current = { onChipReached, onDone };

  useEffect(() => {
    const life = outcome === 'unpaid' ? 600 : 900;
    const timers = [setTimeout(() => callbacks.current.onDone(), life + (outcome === 'paid' ? FLY_GAP_MS * 2 : 0))];
    const timing = (value: Animated.Value, toValue: number, duration: number, delay = 0) =>
      Animated.timing(value, { toValue, duration, delay, useNativeDriver: true });

    if (outcome === 'paid' && !reduce) Animated.sequence([timing(pop, 1, 90), timing(pop, 0, 90)]).start();
    if (outcome === 'duplicate' && !reduce) {
      Animated.sequence([...[1, -1, 1, -1, 1, -1].map((to) => timing(shake, to, 34)), timing(shake, 0, 34)]).start();
    }
    if (outcome !== 'unpaid') timing(opacity, 0, 150, life - 150).start();

    // Wait a frame, so the bubble has been laid out and can be measured.
    const frame = requestAnimationFrame(() => {
      if (outcome === 'paid' && !reduce) {
        offsetBetween(bubble.current, hintButton.current, (offset) => {
          setToButton(offset);
          Animated.parallel(
            flights.map((flight, i) => Animated.timing(flight, { toValue: 1, duration: FLY_MS, delay: FLY_AT_MS + i * FLY_GAP_MS, easing: Easing.in(Easing.quad), useNativeDriver: true })),
          ).start();
        });
      }
      if (outcome === 'unpaid') {
        timers.push(
          setTimeout(() => {
            const leave = () => {
              timing(opacity, 0, 300).start();
              if (!reduce) timing(drift, 1, 300).start();
              timers.push(setTimeout(() => callbacks.current.onChipReached(), 300));
            };
            if (reduce) return leave();
            offsetBetween(bubble.current, chip.current, (offset) => {
              setToChip(offset);
              leave();
            });
          }, 300),
        );
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
    // Runs once for each reaction; the component is keyed by its id.
  }, [outcome, reduce, pop, shake, drift, opacity, flights, hintButton, chip]);

  return (
    <View style={styles.row} pointerEvents="none">
      <Animated.View
        style={{
          opacity,
          transform: [
            { translateX: toChip ? drift.interpolate({ inputRange: [0, 1], outputRange: [0, toChip.x] }) : shake.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] }) },
            { translateY: toChip ? drift.interpolate({ inputRange: [0, 1], outputRange: [0, toChip.y] }) : 0 },
            { scale: toChip ? drift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) : pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
          ],
        }}
      >
        <View ref={bubble} collapsable={false} style={[styles.bubble, styles[outcome]]}>
          {outcome === 'unpaid' && <Icon name="check" size={14} color={colors.mintInk} />}
          <Text style={[styles.text, outcome === 'duplicate' && { color: colors.body }]} numberOfLines={1}>
            {reactionText(reaction)}
          </Text>
          {outcome === 'paid' && <Gem size={18} />}
        </View>
      </Animated.View>
      {toButton &&
        flights.map((flight, i) => {
          // A curve that rises above both ends.
          const lift = Math.min(0, toButton.y) - 70;
          const at = (u: number, middle: number, end: number) => 2 * (1 - u) * u * middle + u * u * end;
          return (
            <Animated.View
              key={i}
              style={[
                styles.flying,
                {
                  opacity: flight.interpolate({ inputRange: [0, 0.01, 0.95, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: flight.interpolate({ inputRange: STEPS, outputRange: STEPS.map((u) => at(u, toButton.x * 0.25, toButton.x)) }) },
                    { translateY: flight.interpolate({ inputRange: STEPS, outputRange: STEPS.map((u) => at(u, lift, toButton.y)) }) },
                  ],
                },
              ]}
            >
              <Gem size={18} />
            </Animated.View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Where the drag bubble sits.
  row: { position: 'absolute', top: -20, left: 0, right: 0, alignItems: 'center', zIndex: 6 },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 2, minHeight: 34 },
  paid: { backgroundColor: GEM.paidBubble, borderWidth: 3, borderColor: GEM.fill },
  unpaid: { backgroundColor: colors.white, borderWidth: 2, borderColor: GEM.addedRim },
  duplicate: { backgroundColor: GEM.knownBubble, borderWidth: 2, borderColor: GEM.knownBubble },
  text: { fontFamily: fonts.display, fontSize: 19, letterSpacing: 1, color: colors.navy },
  flying: { position: 'absolute', top: 8 },
});
