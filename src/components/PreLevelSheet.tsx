import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { costsHeart, levelSpec } from '../game/levels';
import { formatTime } from '../game/storage';
import { BUTTONS, colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Heart, Icon, IconName } from './Icons';
import { Button, Overlay } from './ui';

const TAGS = {
  easy: { label: 'Easy', background: '#DDF3E6', ink: '#1A5A45' },
  medium: { label: 'Medium', background: '#FDF1D4', ink: '#7A5200' },
  hard: { label: 'Hard', background: '#FFE1D6', ink: '#8E3A1B' },
  boss: { label: 'Boss', background: '#E9E0FA', ink: '#4B2E91' },
};

/** What the level holds, before committing to it. */
export function PreLevelSheet({ level, best, onPlay, onClose }: {
  level: number;
  best?: number;
  onPlay: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const spec = levelSpec(level);
  const tag = TAGS[spec.difficulty];

  return (
    <Overlay placement="bottom" onDismiss={onClose}>
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 14 + insets.bottom }]}>
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1} adjustsFontSizeToFit>{level}</Text>
          </View>
          <Text style={styles.title}>Level {level}</Text>
          <Text style={[styles.tag, { backgroundColor: tag.background, color: tag.ink }]}>{tag.label}</Text>
          <View style={styles.facts}>
            <Fact icon="grid" value={`${spec.size} × ${spec.size}`} caption="Grid" />
            <Fact icon="clock" value={spec.timeLimit === null ? 'None' : formatTime(spec.timeLimit)} caption="Timer" />
            <Fact
              icon={spec.list === 'shown' ? 'eye' : 'hidden'}
              value={`${spec.wordCount} words`}
              caption={spec.list === 'shown' ? 'List shown' : 'Lengths only'}
            />
          </View>
          {best !== undefined && <Text style={styles.note}>Your best: {formatTime(best)}</Text>}
          {costsHeart(level) && (
            <View style={styles.noteRow}>
              <Heart size={18} />
              <Text style={styles.note}>You lose 1 heart if you fail.</Text>
            </View>
          )}
          <Button label="Play" icon="play" onPress={onPlay} />
          <Button variant="link" label="Close" onPress={onClose} />
        </ScrollView>
      </View>
    </Overlay>
  );
}

function Fact({ icon, value, caption }: { icon: IconName; value: string; caption: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={26} color={colors.accent} />
      <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.factCaption} numberOfLines={1} adjustsFontSizeToFit>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '100%' },
  content: { alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 18 },
  badge: {
    width: 76, height: 76, borderRadius: 38, padding: 8,
    // Matches the Play button below it.
    backgroundColor: BUTTONS.primary.fill, borderWidth: 4, borderColor: BUTTONS.primary.edge,
    alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.display, fontSize: 32, color: BUTTONS.primary.ink },
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.navy },
  tag: { fontFamily: fonts.heavy, fontSize: 14, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  facts: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  fact: { flex: 1, alignItems: 'center', gap: 4, backgroundColor: colors.white, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 3 },
  factValue: { fontFamily: fonts.display, fontSize: 17, color: colors.navy },
  factCaption: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
});
