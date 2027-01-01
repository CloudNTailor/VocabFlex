import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GEMS_PER_BONUS, PAID_BONUS_PER_LEVEL } from '../game/gems';
import { GEM_HINT_COST } from '../game/hints';
import type { TipId } from '../game/storage';
import { colors, GEM } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Character } from './character';
import { Icon } from './Icons';
import { Button, Overlay } from './ui';

/** `once` tips are never repeated, so they have no "don't show again" box. */
const TIPS: Record<TipId, { eyebrow: string; title: string; body: string; once?: boolean; eyebrowColor?: string }> = {
  hints: {
    eyebrow: 'HINTS',
    title: 'Stuck?',
    body: 'Tap the bulb to light up the first letter of a word you have not found. You get one free hint per try.',
    once: true,
  },
  bonus: {
    eyebrow: 'BONUS WORD',
    eyebrowColor: GEM.fill,
    title: 'You found an extra word!',
    body: `Real words that aren't on your list earn ${GEMS_PER_BONUS} gems, for up to ${PAID_BONUS_PER_LEVEL} words a level. Gems fill your hint button. ${GEM_HINT_COST} gems buys a hint.`,
    once: true,
  },
  hearts: {
    eyebrow: 'NEW · LEVEL 4',
    title: 'Beat the clock',
    body: 'Levels now have a timer. Run out of time or leave, and you lose 1 of your 5 hearts. Winning costs nothing. One comes back every 20 minutes.',
  },
  lengths: {
    eyebrow: 'NEW · LEVEL 10',
    title: 'Words are hidden now',
    body: "You'll see how many words are left and how long each one is. Find them all before the clock runs out.",
  },
  revive: {
    eyebrow: "TIME'S UP",
    title: 'Need a little longer?',
    body: 'When an ad is available, you can watch it for 20 more seconds, once per try. It also gives back the heart you just lost.',
  },
};

/** One-time explanation. `onClose(true)` means "don't show this again". */
export function InfoTip({ tip, picture, onClose }: {
  tip: TipId;
  /** Shown instead of the character. */
  picture?: React.ReactNode;
  onClose: (dontShowAgain: boolean) => void;
}) {
  const [dontShow, setDontShow] = useState(false);
  const { eyebrow, eyebrowColor, title, body, once } = TIPS[tip];

  return (
    <Overlay onDismiss={() => onClose(dontShow)}>
      <View style={styles.card}>
        <ScrollView contentContainerStyle={styles.content}>
          {picture ?? (
            <View style={styles.portrait}>
              <Character pose="tip" width={58} />
            </View>
          )}
          <Text style={[styles.eyebrow, eyebrowColor ? { color: eyebrowColor } : null]}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <Button label="Got it" onPress={() => onClose(dontShow)} />
          {!once && <Pressable
            onPress={() => setDontShow((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: dontShow }}
            style={styles.checkRow}
          >
            <View style={[styles.box, dontShow && styles.boxOn]}>{dontShow && <Icon name="check" size={14} color={colors.white} />}</View>
            <Text style={styles.checkLabel}>Don't show this again</Text>
          </Pressable>}
        </ScrollView>
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.sheet, borderRadius: 24, maxHeight: '100%' },
  content: { alignItems: 'center', gap: 12, padding: 22 },
  portrait: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.grass, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  eyebrow: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.muted },
  title: { fontFamily: fonts.display, fontSize: 25, color: colors.navy, textAlign: 'center' },
  body: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.body, textAlign: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.accent },
  checkLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.body },
});
