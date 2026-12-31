import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ads, useAdReady } from '../ads/adService';
import { clockBehindMs, MAX_HEARTS, msToNextHeart } from '../game/hearts';
import { formatTime } from '../game/storage';
import { useGameState } from '../state/GameState';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Heart } from './Icons';
import { Button, Overlay } from './ui';
import { useNow } from './useNow';

/** Shown when a level can't be started. Closes itself once a heart is back. */
export function OutOfHeartsDialog({ onRefilled, onClose }: { onRefilled: () => void; onClose: () => void }) {
  const { hearts, addHeart } = useGameState();
  const adReady = useAdReady();
  const now = useNow();
  const [watching, setWatching] = useState(false);
  const wait = msToNextHeart(hearts, now);
  const clockWrong = clockBehindMs(hearts, now) > 60_000;

  useEffect(() => {
    if (hearts.hearts > 0) onRefilled();
  }, [hearts.hearts, onRefilled]);

  const watch = async () => {
    setWatching(true);
    if (await ads.showRewarded()) addHeart();
    else setWatching(false);
  };

  return (
    <Overlay onDismiss={onClose}>
      <View style={styles.card}>
        <View style={styles.hearts} accessibilityLabel={`0 of ${MAX_HEARTS} hearts`}>
          {Array.from({ length: MAX_HEARTS }, (_, i) => (
            <Heart key={i} size={38} variant={i === 0 ? 'next' : 'empty'} />
          ))}
        </View>
        <Text style={styles.title}>Out of hearts</Text>
        <View style={styles.wait}>
          <Text style={styles.small}>Next heart in</Text>
          <Text style={styles.countdown}>{formatTime(Math.ceil((wait ?? 0) / 1000))}</Text>
          <Text style={styles.small}>
            {clockWrong ? 'Your device clock is behind. Check the date and time.' : 'A heart comes back every 20 minutes.'}
          </Text>
        </View>
        {adReady && (
          <Button
            variant="ad"
            label={watching ? 'Playing ad…' : 'Watch an ad for +1 heart'}
            icon="play"
            onPress={watch}
            busy={watching}
          />
        )}
        <Button variant="link" label="Back to map" onPress={onClose} disabled={watching} />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.sheet, borderRadius: 24, padding: 22, alignItems: 'center', gap: 12 },
  hearts: { flexDirection: 'row', gap: 6 },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.navy },
  wait: { alignItems: 'center' },
  small: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
  countdown: { fontFamily: fonts.display, fontSize: 42, color: colors.dangerInk, fontVariant: ['tabular-nums'] },
});
