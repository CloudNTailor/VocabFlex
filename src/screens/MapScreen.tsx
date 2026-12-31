import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart, Icon } from '../components/Icons';
import { OutOfHeartsDialog } from '../components/OutOfHeartsDialog';
import { PreLevelSheet } from '../components/PreLevelSheet';
import { CircleButton } from '../components/ui';
import { useNow } from '../components/useNow';
import { MAX_HEARTS, msToNextHeart } from '../game/hearts';
import { costsHeart } from '../game/levels';
import { formatTime } from '../game/storage';
import { LevelMap } from '../map/LevelMap';
import { useGameState } from '../state/GameState';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

interface Props {
  /** The level just won, to animate the advance from. */
  celebrateFrom?: number;
  /** A level whose popup should open (after any animation). */
  openLevel?: number;
  onPlay: (level: number) => void;
  onSettings: () => void;
}

export function MapScreen({ celebrateFrom, openLevel, onPlay, onSettings }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { settings, progress, hearts } = useGameState();
  const [celebrating, setCelebrating] = useState(celebrateFrom);
  const [selected, setSelected] = useState(openLevel ?? null);
  const [outOfHearts, setOutOfHearts] = useState(false);

  const endCelebration = useCallback(() => setCelebrating(undefined), []);
  const popup = celebrating === undefined ? selected : null;
  const noHearts = hearts.hearts === 0;
  const closeDialog = useCallback(() => setOutOfHearts(false), []);

  return (
    <View style={styles.screen}>
      <LevelMap
        width={width}
        height={height}
        current={progress.current}
        celebrateFrom={celebrating}
        onCelebrationEnd={endCelebration}
        onSelectLevel={setSelected}
      />

      <View style={[styles.top, { top: insets.top + 12, left: insets.left + 16, right: insets.right + 16 }]} pointerEvents="box-none">
        <HeartsPill />
        <CircleButton label="Settings" icon="gear" onPress={onSettings} />
      </View>

      <Pressable
        onPress={onSettings}
        accessibilityRole="button"
        accessibilityLabel="Language. Change in settings"
        style={({ pressed }) => [styles.language, styles.rim, { bottom: insets.bottom + 18, left: insets.left + 16 }, pressed && { opacity: 0.7 }]}
      >
        <Icon name="globe" size={18} />
        <Text style={styles.languageText}>{settings.language.toUpperCase()}</Text>
      </Pressable>

      {popup !== null && !outOfHearts && (
        <PreLevelSheet
          level={popup}
          best={progress.best[popup]}
          onPlay={() => (noHearts && costsHeart(popup) ? setOutOfHearts(true) : onPlay(popup))}
          onClose={() => setSelected(null)}
        />
      )}
      {outOfHearts && <OutOfHeartsDialog onRefilled={closeDialog} onClose={closeDialog} />}
    </View>
  );
}

/** Hearts left and the time to the next one. */
function HeartsPill() {
  const { hearts } = useGameState();
  const now = useNow();
  const wait = msToNextHeart(hearts, now);
  return (
    <View style={[styles.hearts, styles.rim]} accessibilityLabel={`${hearts.hearts} of ${MAX_HEARTS} hearts`}>
      <Heart size={30} />
      <View>
        <Text style={styles.count}>{hearts.hearts}/{MAX_HEARTS}</Text>
        <Text style={styles.wait}>{wait === null ? 'Full' : `+1 in ${formatTime(Math.ceil(wait / 1000))}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rim: { backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.creamRim },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingVertical: 4, paddingLeft: 10, paddingRight: 18 },
  count: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: colors.navy },
  wait: { fontFamily: fonts.bold, fontSize: 12, color: '#6B5A48', fontVariant: ['tabular-nums'] },
  language: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, borderRadius: 22, paddingHorizontal: 16 },
  languageText: { fontFamily: fonts.heavy, fontSize: 15, color: colors.navy },
});
