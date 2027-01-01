import * as SplashScreen from 'expo-splash-screen';
import { isLoaded } from 'expo-font';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Button } from '../components/ui';
import { useReduceMotion } from '../components/useReduceMotion';
import { LoadingArt } from '../loading/LoadingArt';
import { barStages, LoadState } from '../loading/loadSteps';
import { colors, LOGO_CORAL, LOGO_TURQUOISE, PAPER } from '../theme/colors';
import { fonts } from '../theme/fonts';

/**
 * Width of the native splash logo (`imageWidth` in app.json). Android 12+ clips
 * the splash image to a 192dp circle, so it has to be smaller there; the logo
 * then grows to its full size. Web has no native splash.
 */
const NATIVE_LOGO_SIZE = Platform.select({ android: 152, ios: 210, default: null });
/** The logo stays at least this long, so it doesn't just flash. */
const MIN_VISIBLE_MS = 1000;
const FADE_MS = 350;
/** The shortest time the bar takes to reach 100% before the fade. */
const FILL_MS = 300;
const ART_FADE_MS = 400;
/** The colour takes at least this long to rise, so a quick launch doesn't flash. */
const RISE_MS = 800;
const WAKE_MS = 300;
const TITLE_SLOT = 52;

interface Props {
  state: LoadState;
  /** The app underneath has drawn and can be revealed. */
  appDrawn: boolean;
  onRetry: () => void;
  onDone: () => void;
}

/**
 * Continues the native splash (same logo, size, position and paper colour) while
 * the faded map appears around it and takes colour with progress, then fades
 * away. The progress bar and errors sit below the logo without moving it.
 */
export function LoadingScreen({ state, appDrawn, onRetry, onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const tablet = Math.min(width, height) >= 600;
  const logoSize = tablet ? 280 : Math.min(210, Math.round(width * 0.65));
  const startScale = (NATIVE_LOGO_SIZE ?? logoSize) / logoSize;
  const barWidth = tablet ? 360 : Math.min(260, width - 48);
  const barHeight = tablet ? 28 : 21;
  const grown = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const art = useRef(new Animated.Value(0)).current;
  const ramp = useRef(new Animated.Value(0)).current;
  const wake = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReduceMotion();
  // The colour follows the bar, held back while the ramp is still running.
  const rise = useMemo(() => Animated.multiply(bar, ramp).interpolate({ inputRange: [0, 1], outputRange: [0, 1] }), [bar, ramp]);
  const full = useRef(new Animated.Value(1)).current;
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  /** Swaps the native splash for this screen once the logo is on it. */
  const reveal = useCallback(() => {
    SplashScreen.hide();
    setShownAt((at) => at ?? Date.now());
  }, []);

  useEffect(() => {
    // In case the image never reports loading.
    const id = setTimeout(reveal, 600);
    return () => clearTimeout(id);
  }, [reveal]);

  useEffect(() => {
    if (shownAt === null) return;
    Animated.timing(art, { toValue: 1, duration: ART_FADE_MS, useNativeDriver: true }).start();
    Animated.timing(ramp, { toValue: 1, duration: RISE_MS, useNativeDriver: true }).start();
  }, [shownAt, art, ramp]);

  // From the native splash's logo size to this screen's, once the splash has faded.
  useEffect(() => {
    if (shownAt === null) return;
    Animated.timing(grown, { toValue: 1, duration: 350, delay: 150, useNativeDriver: true }).start();
  }, [shownAt, grown]);

  // Moves the bar while steps run; the last stretch to 100% belongs to the fade below.
  const { status, progress } = state;
  const end = state.status === 'loading' ? state.end : 0;
  useEffect(() => {
    if (shownAt === null || status === 'ready') return;
    let cancelled = false;
    bar.stopAnimation((from) => {
      if (cancelled || status === 'error') return;
      const stages = barStages(from, progress, end).map(({ to, duration }) =>
        Animated.timing(bar, { toValue: to, duration, easing: Easing.linear, useNativeDriver: true }),
      );
      Animated.sequence(stages).start();
    });
    return () => {
      cancelled = true;
    };
  }, [shownAt, status, progress, end, bar]);

  // Which step is running is only spelled out when loading takes noticeably long.
  useEffect(() => {
    if (shownAt === null) return;
    const id = setTimeout(() => setSlow(true), MIN_VISIBLE_MS);
    return () => clearTimeout(id);
  }, [shownAt]);

  useEffect(() => {
    if (!appDrawn || shownAt === null) return;
    const wait = Math.max(0, shownAt + MIN_VISIBLE_MS - Date.now());
    const fade = Animated.sequence([
      Animated.timing(bar, { toValue: 1, duration: Math.max(FILL_MS, wait), useNativeDriver: true }),
      Animated.timing(wake, { toValue: 1, duration: reduceMotion ? 0 : WAKE_MS, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }),
    ]);
    fade.start(({ finished }) => {
      if (finished) done.current();
    });
    return () => fade.stop();
  }, [appDrawn, shownAt, opacity, bar, wake, reduceMotion]);

  // Text waits for its fonts rather than switching typeface in front of the player.
  const fontsReady = isLoaded(fonts.display);
  const showText = fontsReady || state.progress > 0 || state.status !== 'loading';
  const family = (name: string) => (fontsReady ? { fontFamily: name } : { fontWeight: '700' as const });

  // Top of the title slot, bar and status block; the status line follows the slot, bar and gaps.
  const belowTop = height / 2 + logoSize / 2 + 14;
  const statusTop = belowTop + TITLE_SLOT + 12 + barHeight + 12;

  const logo = (
    <Animated.Image
      source={require('../../assets/images/logo.png')}
      style={{
        width: logoSize,
        height: logoSize,
        transform: [{ scale: grown.interpolate({ inputRange: [0, 1], outputRange: [startScale, 1] }) }],
      }}
      resizeMode="contain"
      fadeDuration={0}
      onLoadEnd={reveal}
      accessibilityLabel="VocabFlex"
    />
  );

  return (
    <Animated.View style={[styles.screen, { opacity }]} pointerEvents={appDrawn ? 'none' : 'auto'}>
      <LoadingArt
        key={reduceMotion ? 'still' : 'rising'}
        width={width}
        height={height}
        logoTop={height / 2 - logoSize / 2}
        statusTop={statusTop}
        opacity={art}
        rise={reduceMotion ? full : rise}
        wake={wake}
      />
      {state.status === 'error' ? (
        // Logo and message centred together, so Retry is on screen even on small phones.
        <ScrollView contentContainerStyle={styles.errorLayout}>
          {logo}
          <View style={styles.card} accessibilityRole="alert">
            <Text style={[styles.heading, family(fonts.display)]}>Couldn't load the game</Text>
            <Text style={[styles.text, family(fonts.bold)]}>Check that your device has some free space, then try again.</Text>
            <Text style={[styles.detail, family(fonts.bold)]} numberOfLines={3}>{state.message}</Text>
            <Button label="Retry" onPress={onRetry} />
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.center} pointerEvents="none">{logo}</View>
          <View style={[styles.below, { top: belowTop }]}>
            {/* The slot keeps its height, so the bar doesn't move when the title appears. */}
            <View style={styles.titleSlot}>
              {showText && <Text style={[styles.title, family(fonts.display)]}>VocabFlex</Text>}
            </View>
            <View
              style={[styles.track, { width: barWidth, height: barHeight, borderRadius: barHeight / 2 }]}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(state.progress * 100) }}
            >
              <Animated.View
                style={[
                  styles.fill,
                  {
                    width: barWidth,
                    borderRadius: barHeight / 2,
                    transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-barWidth, 0] }) }],
                  },
                ]}
              >
                {/* Moves against the fill, so the gradient stays put on the track and the
                    leading edge turns from turquoise to coral as the bar advances. */}
                <Animated.View
                  style={{ transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [barWidth, 0] }) }] }}
                >
                  <Svg width={barWidth} height={barHeight}>
                    <Defs>
                      <LinearGradient id="loadingBar" x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0.1" stopColor={LOGO_TURQUOISE} />
                        <Stop offset="0.9" stopColor={LOGO_CORAL} />
                      </LinearGradient>
                    </Defs>
                    <Rect width={barWidth} height={barHeight} fill="url(#loadingBar)" />
                  </Svg>
                </Animated.View>
              </Animated.View>
            </View>
            {slow && state.status === 'loading' && (
              <Text style={[styles.text, family(fonts.bold)]}>
                {state.label}…{state.measured ? ` ${Math.round(state.progress * 100)}%` : ''}
              </Text>
            )}
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: PAPER, zIndex: 100 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  below: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 12, paddingHorizontal: 24 },
  errorLayout: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 },
  title: { fontSize: 32, color: colors.navy },
  titleSlot: { height: TITLE_SLOT, justifyContent: 'center' },
  track: { overflow: 'hidden', backgroundColor: colors.track, boxShadow: '0px 1px 0px rgba(255,255,255,0.8)' },
  fill: { height: '100%', overflow: 'hidden' },
  card: {
    width: '100%', maxWidth: 340, alignItems: 'center', gap: 8, padding: 16,
    backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.creamRim, borderRadius: 24,
  },
  heading: { fontSize: 20, color: colors.navy, textAlign: 'center' },
  text: { fontSize: 14, color: colors.body, textAlign: 'center' },
  detail: { fontSize: 12, color: colors.muted, textAlign: 'center' },
});
