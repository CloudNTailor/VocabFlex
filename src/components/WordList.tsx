import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ListMode } from '../game/levels';
import { toLetters } from '../game/generator';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Icon } from './Icons';

interface Props {
  mode: ListMode;
  words: string[];
  /** Indices into `words` already found. */
  found: number[];
  /** Indices of words the player asked a hint for and hasn't found. */
  hinted: number[];
  language: string;
}

/** "Found 3 of 8", shown above the words. */
export function Tally({ found, total }: { found: number; total: number }) {
  return (
    <Text style={styles.tally}>
      Found <Text style={styles.tallyCount}>{found}</Text> of {total}
    </Text>
  );
}

/** The words under the grid: either spelled out, or only their lengths. */
export function WordList({ mode, words, found, hinted, language }: Props) {
  const done = new Set(found);
  const marked = new Set(hinted);
  if (mode === 'lengths') {
    // Remaining lengths first, shortest to longest, then the found ones.
    const chips = words
      .map((word, index) => ({ index, length: toLetters(word).length, found: done.has(index) }))
      .sort((a, b) => Number(a.found) - Number(b.found) || a.length - b.length);
    return (
      <ScrollView style={styles.fill} contentContainerStyle={styles.panelWrap}>
        <View style={styles.panel}>
          <View style={styles.meter}>
            <View style={[styles.meterFill, { width: `${(found.length / words.length) * 100}%` }]} />
          </View>
          <View style={styles.chips}>
            {chips.map((chip) => (
              <View
                key={chip.index}
                style={[styles.chip, chip.found && styles.chipFound, marked.has(chip.index) && styles.hinted]}
                accessibilityLabel={`${chip.length} letters, ${chip.found ? 'found' : marked.has(chip.index) ? 'hinted' : 'not found'}`}
              >
                {chip.found && <Icon name="check" size={11} color={colors.mintInk} />}
                <Text style={[styles.chipText, chip.found && { color: colors.mintInk }]}>{chip.length}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.caption}>letters per word</Text>
        </View>
      </ScrollView>
    );
  }

  const sorted = words.map((word, index) => ({ word, index })).sort((a, b) => a.word.localeCompare(b.word, language));
  const compact = words.length > 9;
  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.grid}>
        {sorted.map(({ word, index }) => (
          <View key={index} style={styles.cell}>
            <View
              style={[styles.pill, compact && styles.pillCompact, done.has(index) && styles.pillFound, marked.has(index) && styles.hinted]}
              accessibilityLabel={marked.has(index) ? `${word}, hinted` : undefined}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.word, compact && styles.wordCompact, done.has(index) && styles.wordFound]}>
                {word}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch' },
  tally: { fontFamily: fonts.display, fontSize: 20, color: colors.navy },
  tallyCount: { color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 4, paddingBottom: 8 },
  cell: { width: '33.333%', padding: 3 },
  pill: { height: 38, borderRadius: 19, paddingHorizontal: 6, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.track, justifyContent: 'center' },
  pillCompact: { height: 30, borderRadius: 15 },
  pillFound: { backgroundColor: '#E1E7E9', borderColor: '#E1E7E9' },
  word: { fontFamily: fonts.heavy, fontSize: 14, color: colors.navy, textAlign: 'center' },
  wordCompact: { fontSize: 12.5 },
  wordFound: { color: colors.muted, textDecorationLine: 'line-through' },
  panelWrap: { paddingBottom: 8 },
  panel: { backgroundColor: colors.white, borderRadius: 20, padding: 12, alignItems: 'center', gap: 8 },
  meter: { width: '70%', height: 6, borderRadius: 3, backgroundColor: '#E4EAEC', overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  chip: {
    width: 46, height: 36, borderRadius: 18, borderWidth: 2, borderColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: colors.white,
  },
  hinted: { backgroundColor: '#FFE7B0', borderColor: colors.goldDark, borderWidth: 3 },
  chipFound: { backgroundColor: colors.mintPale, borderColor: colors.mintPale },
  chipText: { fontFamily: fonts.display, fontSize: 18, color: colors.navy },
  caption: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
});
