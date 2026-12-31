import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Character } from '../components/character';
import { colors } from '../theme/colors';
import { EDGE_HEIGHT, FrontEdge } from './FrontEdge';
import {
  FRONT_LEAD,
  Landmark,
  landmarkAt,
  LEVELS_AHEAD,
  MAP_BOTTOM,
  MAP_WIDTH,
  nodeState,
  nodeX,
  nodeY,
  TILE_HEIGHT,
  tileTop,
} from './geometry';
import { MapNode } from './MapNode';
import { NODE_BOX } from './nodeArt';
import { LANDMARK_BOX, LandmarkArt, SceneryTile } from './Scenery';
import { TRAIL_PAD, TrailSegment } from './TrailSegment';

/** Wider screens get a centred column, so nodes don't become enormous. */
const MAX_COLUMN = 600;
/** Where on screen the current node rests, as a fraction of the height. */
const FOCUS = 0.62;
/** Extra world drawn above and below the screen. */
const OVERSCAN = 260;
const WIN_MS = 2000;

/** Samples an easing curve, since native-driven interpolation can't take one. */
function ramp(t: Animated.Value, start: number, end: number, from: number, to: number, easing = Easing.out(Easing.quad)) {
  const steps = Array.from({ length: 9 }, (_, i) => i / 8);
  return t.interpolate({
    inputRange: steps.map((u) => start + (end - start) * u),
    outputRange: steps.map((u) => from + (to - from) * easing(u)),
    extrapolate: 'clamp',
  });
}

/** Where the character stands beside a node. */
const standing = (level: number) => {
  const x = nodeX(level);
  return { x: x >= 270 ? x - 88 : x + 36, y: nodeY(level) - 56 };
};

interface Props {
  width: number;
  height: number;
  current: number;
  /** The level just won, to play the advance animation from. */
  celebrateFrom?: number;
  onCelebrationEnd: () => void;
  onSelectLevel: (level: number) => void;
}

/**
 * The endless winding map. Only the tiles, nodes and landmarks near the screen
 * are mounted. Layers, bottom to top: faded scenery, colour scenery clipped at
 * the front, the front's edge, walked trail, landmarks, nodes, character.
 */
export function LevelMap({ width, height, current, celebrateFrom, onCelebrationEnd, onSelectLevel }: Props) {
  const column = Math.min(width, MAX_COLUMN);
  const s = column / MAP_WIDTH;
  const worldTop = Math.min(nodeY(current + LEVELS_AHEAD) - 100, MAP_BOTTOM - height / s);
  const contentHeight = (MAP_BOTTOM - worldTop) * s;
  /** World y to content pixels. */
  const py = (y: number) => (y - worldTop) * s;
  const scrollFor = useCallback(
    (level: number) => Math.max(0, Math.min(contentHeight - height, (nodeY(level) - worldTop) * s - height * FOCUS)),
    [contentHeight, height, worldTop, s],
  );

  const scroll = useRef<ScrollView>(null);
  const [offset, setOffset] = useState(() => scrollFor(celebrateFrom ?? current));
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    // Re-window in coarse steps rather than on every frame.
    if (Math.abs(y - offset) > (OVERSCAN / 2) * s) setOffset(y);
  };

  // Only for the first frame: a changing contentOffset would fight the user's scrolling.
  const [initialOffset] = useState(() => ({ x: 0, y: offset }));

  const celebrating = celebrateFrom !== undefined;
  const t = useRef(new Animated.Value(celebrating ? 0 : WIN_MS)).current;
  const laidOut = useRef(false);
  const onEnd = useRef(onCelebrationEnd);
  onEnd.current = onCelebrationEnd;

  const jumpTo = (y: number, animated: boolean) => {
    scroll.current?.scrollTo({ y, animated });
    setOffset(y);
  };

  useEffect(() => {
    if (!celebrating) return;
    t.setValue(0);
    const animation = Animated.timing(t, { toValue: WIN_MS, duration: WIN_MS, easing: Easing.linear, useNativeDriver: true });
    const follow = setTimeout(() => jumpTo(scrollFor(current), true), 900);
    animation.start(({ finished }) => {
      if (finished) onEnd.current();
    });
    return () => {
      clearTimeout(follow);
      animation.stop();
    };
    // Runs once per celebration; a resize mid-animation shouldn't restart it.
  }, [celebrating]);

  const skip = () => {
    t.setValue(WIN_MS);
    jumpTo(scrollFor(current), false);
    onEnd.current();
  };

  // Keep the current level in place when the screen size changes.
  useEffect(() => {
    if (laidOut.current) jumpTo(scrollFor(celebrateFrom ?? current), false);
  }, [width, height, current]);

  const from = celebrateFrom ?? current;
  const front = nodeY(current) - FRONT_LEAD;
  /** How far the front still has to travel during the win animation, in pixels. */
  const travel = (nodeY(from) - nodeY(current)) * s;
  const slide = ramp(t, 250, 1150, travel, 0);
  const unslide = ramp(t, 250, 1150, -travel, 0);

  // ----- what is near the screen -----
  const viewTop = worldTop + offset / s - OVERSCAN;
  const viewBottom = worldTop + (offset + height) / s + OVERSCAN;
  const firstTile = Math.max(0, Math.floor((MAP_BOTTOM - viewBottom) / TILE_HEIGHT));
  const lastTile = Math.floor((MAP_BOTTOM - viewTop) / TILE_HEIGHT);
  const tiles = Array.from({ length: Math.max(0, lastTile - firstTile + 1) }, (_, i) => firstTile + i);

  const lowest = Math.max(1, Math.floor(1 - viewBottom / 100));
  const highest = Math.min(current + LEVELS_AHEAD, Math.ceil(1 - viewTop / 100));
  const levels = Array.from({ length: Math.max(0, highest - lowest + 1) }, (_, i) => highest - i);
  const landmarks = levels.map(landmarkAt).filter((l): l is Landmark => l !== null);

  // The colour layer starts at the front and only needs to reach the screen's bottom.
  const clipTop = py(front);
  const clipHeight = Math.max(0, py(Math.min(MAP_BOTTOM, viewBottom + travel / s)) - clipTop);
  const fadedBelow = front + travel / s + EDGE_HEIGHT;

  const tileStyle = (index: number, shift = 0) => ({ position: 'absolute', left: 0, top: py(tileTop(index) - 1) - shift }) as const;
  const at = (x: number, y: number) => ({ position: 'absolute', left: x * s, top: py(y) }) as const;

  const pipFrom = standing(from);
  const pipTo = standing(current);
  const hop = useMemo(() => {
    // Three hops from the old node to the new one.
    const keys = [0, 1 / 6, 1 / 3, 1 / 2, 2 / 3, 5 / 6, 1];
    const inputRange = keys.map((k) => 900 + 600 * k);
    const axis = (delta: number, lift: number) =>
      t.interpolate({ inputRange, outputRange: keys.map((k, i) => -delta * (1 - k) - (i % 2 ? lift : 0)), extrapolate: 'clamp' });
    return [{ translateX: axis((pipTo.x - pipFrom.x) * s, 0) }, { translateY: axis((pipTo.y - pipFrom.y) * s, 14 * s) }];
  }, [t, s, pipFrom.x, pipFrom.y, pipTo.x, pipTo.y]);

  /** A node's art box. Sized (not a zero-size anchor) so Android delivers touches. */
  const nodeBox = (level: number) =>
    ({
      ...at(nodeX(level) - NODE_BOX / 2, nodeY(level) - NODE_BOX / 2),
      width: NODE_BOX * s,
      height: NODE_BOX * s,
    }) as const;

  const renderNode = (level: number) => {
    const state = nodeState(level, current);
    const node = <MapNode level={level} state={state} scale={s} onPress={onSelectLevel} />;
    const before = nodeState(level, from);
    if (!celebrating || before === state) {
      return (
        <View key={level} pointerEvents="box-none" style={nodeBox(level)}>
          {node}
        </View>
      );
    }
    // Cross over from the old look: the beaten node flips, newly reachable ones pop.
    const flip = level === from;
    const start = flip ? 60 : 1450;
    const out = flip
      ? { transform: [{ scaleX: ramp(t, start, start + 120, 1, 0) }] }
      : { opacity: ramp(t, start, start + 120, 1, 0) };
    const scale = flip
      ? { transform: [{ scaleX: ramp(t, 180, 300, 0, 1) }] }
      : {
          opacity: ramp(t, start, start + 120, 0, 1),
          transform: [{ scale: ramp(t, start, start + 300, 0.8, 1, Easing.back(3)) }],
        };
    return (
      <View key={level} pointerEvents="none" style={nodeBox(level)}>
        <Animated.View style={[StyleSheet.absoluteFill, out]}>
          <MapNode level={level} state={before} scale={s} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, scale]}>{node}</Animated.View>
      </View>
    );
  };

  const hazeOverFaded = worldTop + offset / s < front;

  return (
    <View style={[styles.fill, { width }]}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={onScroll}
        onContentSizeChange={() => {
          if (laidOut.current) return;
          laidOut.current = true;
          scroll.current?.scrollTo({ y: scrollFor(from), animated: false });
        }}
        contentOffset={initialOffset}
        overScrollMode="never"
      >
        <View style={{ height: contentHeight, width: column, alignSelf: 'center', overflow: 'hidden' }}>
          {tiles
            .filter((i) => tileTop(i) < fadedBelow)
            .map((i) => (
              <View key={`faded${i}`} pointerEvents="none" style={tileStyle(i)}>
                <SceneryTile index={i} variant="Faded" scale={s} />
              </View>
            ))}

          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: clipTop, width: column, height: clipHeight, overflow: 'hidden', transform: [{ translateY: slide }] }}
          >
            <Animated.View style={{ transform: [{ translateY: unslide }] }}>
              {tiles
                .filter((i) => tileTop(i) + TILE_HEIGHT > front)
                .map((i) => (
                  <View key={`full${i}`} style={tileStyle(i, clipTop)}>
                    <SceneryTile index={i} variant="Full" scale={s} />
                  </View>
                ))}
            </Animated.View>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: clipTop - (EDGE_HEIGHT / 2) * s, transform: [{ translateY: slide }] }}
          >
            <FrontEdge scale={s} />
          </Animated.View>

          {levels
            .filter((level) => level < current)
            .map((level) => (
              <Animated.View
                key={`trail${level}`}
                pointerEvents="none"
                style={[
                  { position: 'absolute', left: 0, top: py(nodeY(level + 1) - TRAIL_PAD) },
                  celebrating && level >= from && { opacity: ramp(t, 700, 1100, 0, 1) },
                ]}
              >
                <TrailSegment level={level} scale={s} />
              </Animated.View>
            ))}

          {landmarks.map(({ level, kind, x, y }) => {
            const [left, top] = LANDMARK_BOX[kind];
            const awake = current > level;
            const waking = awake && celebrating && from <= level;
            return (
              <View key={`mark${level}`} pointerEvents="none" style={at(x + left, y + top)}>
                {(!awake || waking) && <LandmarkArt kind={kind} variant="Faded" scale={s} />}
                {awake && (
                  <Animated.View style={waking && [styles.origin, { opacity: ramp(t, 500, 900, 0, 1) }]}>
                    <LandmarkArt kind={kind} variant="Full" scale={s} />
                  </Animated.View>
                )}
              </View>
            );
          })}

          {levels.map(renderNode)}

          <Animated.View pointerEvents="none" style={[at(pipTo.x, pipTo.y), { transform: hop }]}>
            <Character width={52 * s} />
          </Animated.View>
        </View>
      </ScrollView>

      <View pointerEvents="none" style={styles.haze}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="map-haze" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={hazeOverFaded ? '#F3EFE2' : '#B4D2BC'} stopOpacity={0.95} />
              <Stop offset="1" stopColor={hazeOverFaded ? '#ECE8D8' : '#97C2B6'} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#map-haze)" />
        </Svg>
      </View>

      {celebrating && <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityLabel="Skip animation" />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.meadow },
  /** Lays one version of a landmark over the other. */
  origin: { position: 'absolute', left: 0, top: 0 },
  haze: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
});
