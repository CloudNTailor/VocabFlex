import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LevelBonus } from '../game/gems';
import { CIRCLE_BUTTON, colors, GEM } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Gem } from './Gem';
import { Button, Overlay } from './ui';

/** The level's bonus words, newest first, over a covered board. */
export function BonusList({ bonus, completed, onClose }: { bonus: LevelBonus; completed: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Pay stops for good once it stops, so the paid words are the first ones found.
  const words = bonus.found.map((word, i) => ({ word, paid: i < bonus.paid })).reverse();

  return (
    <View style={styles.cover}>
      <Overlay placement="bottom" dim={false} onDismiss={onClose}>
        <View style={[styles.sheet, { maxHeight: height * 0.7, paddingBottom: 10 + insets.bottom }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>Bonus words</Text>
            <Text style={styles.sub}>Clock paused</Text>
            {completed && <Text style={styles.sub}>This level is finished, so bonus words pay no gems.</Text>}
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.grid}>
            {words.length === 0 ? (
              <Text style={styles.empty}>No bonus words yet. Swipe a real word that isn't on your list.</Text>
            ) : (
              words.map(({ word, paid }) => (
                <View key={word} style={styles.cell}>
                  <View style={styles.word} accessibilityLabel={paid ? `${word}, paid` : word}>
                    <Text style={styles.wordText} numberOfLines={1} adjustsFontSizeToFit>{word}</Text>
                    {paid && <Gem size={11} />}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
          <Button label="Back to puzzle" onPress={onClose} />
        </View>
      </Overlay>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.background, zIndex: 10 },
  sheet: {
    backgroundColor: CIRCLE_BUTTON.fill, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 10, gap: 12,
    boxShadow: '0 -4px 20px rgba(40,55,107,0.12)',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.creamRim },
  head: { alignItems: 'center' },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.navy },
  sub: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, textAlign: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '33.333%', padding: 3 },
  word: {
    height: 34, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    paddingHorizontal: 6, backgroundColor: colors.white, borderWidth: 2, borderColor: GEM.emptyTrack,
  },
  wordText: { fontFamily: fonts.heavy, fontSize: 14, color: colors.navy, flexShrink: 1 },
  empty: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.body, textAlign: 'center', paddingVertical: 20 },
});
