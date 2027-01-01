import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GEM_HINT_COST } from '../game/hints';
import { colors, GEM } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Gem } from './Gem';
import { Button, Overlay } from './ui';

interface Props {
  balance: number;
  /** Which options can be taken now. */
  gems: boolean;
  video: boolean;
  /** The level is won already, so it earns nothing more. */
  completed: boolean;
  watching: boolean;
  /** Fading out after a purchase. */
  closing: boolean;
  onBuy: () => void;
  onWatch: () => void;
  onClose: () => void;
}

/** "Need a hint?": spend gems or watch a video. The board is covered and the clock stopped. */
export function HintPrompt({ balance, gems, video, completed, watching, closing, onBuy, onWatch, onClose }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (closing) Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start();
  }, [closing, opacity]);

  // An ad that loads while the card is open fades its button in.
  const videoFade = useRef(new Animated.Value(1)).current;
  const hadVideo = useRef(video);
  useEffect(() => {
    if (video && !hadVideo.current) {
      videoFade.setValue(0.3);
      Animated.timing(videoFade, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    }
    hadVideo.current = video;
  }, [video, videoFade]);

  const short = balance < GEM_HINT_COST;
  const canBuy = gems && !watching && !closing;
  const caption = completed
    ? "Finished levels don't pay gems."
    : short
      ? `${GEM_HINT_COST - balance} more to go. Find bonus words to earn gems.`
      : null;

  return (
    <Animated.View style={[styles.cover, { opacity }]} pointerEvents={closing ? 'none' : 'auto'}>
      <Overlay onDismiss={() => !watching && !closing && onClose()}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.head}>
              <Text style={styles.title}>Need a hint?</Text>
              <Text style={styles.sub}>The clock is paused.</Text>
            </View>
            <Button
              label={`Use ${GEM_HINT_COST} gems`}
              iconNode={<Gem size={20} outlined={canBuy} />}
              detail={short ? `${balance} of ${GEM_HINT_COST} gems` : `You have ${balance}`}
              onPress={onBuy}
              disabled={!canBuy}
            />
            {(short || caption) && (
              <View style={styles.progress}>
                {short && (
                  <View style={styles.track}>
                    <View style={[styles.trackFill, { width: `${(balance / GEM_HINT_COST) * 100}%` }]} />
                  </View>
                )}
                {caption && <Text style={styles.sub}>{caption}</Text>}
              </View>
            )}
            <Animated.View style={[styles.stretch, { opacity: videoFade }]}>
              <Button
                variant="ad"
                label={watching ? 'Playing ad…' : 'Watch video'}
                icon="play"
                detail={watching ? undefined : video ? 'Short ad' : 'No video ready yet'}
                onPress={onWatch}
                busy={watching}
                disabled={!video && !watching}
              />
            </Animated.View>
            <Button variant="link" label={!gems && !video && !watching ? 'Back to puzzle' : 'Not now'} onPress={onClose} disabled={watching || closing} />
          </ScrollView>
        </View>
      </Overlay>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.background, zIndex: 10 },
  card: { backgroundColor: colors.sheet, borderRadius: 24, maxHeight: '100%' },
  content: { alignItems: 'center', gap: 12, padding: 22 },
  head: { alignItems: 'center' },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.navy, textAlign: 'center' },
  sub: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  progress: { alignSelf: 'stretch', gap: 6, paddingHorizontal: 6, marginTop: -6 },
  track: { height: 8, borderRadius: 4, backgroundColor: GEM.emptyTrack, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4, backgroundColor: GEM.fill },
});
