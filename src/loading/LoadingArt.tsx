import React, { memo } from 'react';
import { Animated, Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PAPER } from '../theme/colors';
import { ART_WIDTH, artLayout, COLOUR_KEEP, REPEAT_KEEP, TILE_HEIGHT } from './artLayout';

// Rasterised by `npm run loading-art`, so no large SVG is parsed while the database copies.
const FIRST_FADED = require('../../assets/loading/first-faded.png');
const REPEAT_FADED = require('../../assets/loading/repeat-faded.png');
const FIRST_COLOUR = require('../../assets/loading/first-colour.png');
const MILL_FADED = require('../../assets/loading/mill-faded.png');
const GATE_FADED = require('../../assets/loading/gate-faded.png');
const WELL_FADED = require('../../assets/loading/well-faded.png');
const WELL_COLOUR = require('../../assets/loading/well-colour.png');

/** The soft edge of the colour is this many stacked copies, each a step shorter. */
const STEPS = Array.from({ length: 8 }, (_, i) => i);
const FEATHER = 26;
const SIDE_WIDTH = 30;
/** How much of a side strip's width fades towards the middle of the screen. */
const SIDE_FEATHER = 21;

function Picture({ source, style }: { source: ImageSourcePropType; style: object }) {
  return <Image source={source} style={[styles.picture, style]} resizeMode="stretch" fadeDuration={0} />;
}

/**
 * One rectangle of the coloured map, revealed from the bottom of the screen as
 * `rise` goes from 0 to 1. The window slides up while the picture slides down
 * inside it, which keeps the picture still and stays on the native driver.
 * Stacked with opacity 1/(n - i), the copies add up to a straight fade.
 */
function Colour({ rise, height, screenWidth, tile, span, feather }: {
  rise: Animated.AnimatedInterpolation<number> | Animated.Value;
  height: number;
  screenWidth: number;
  tile: number;
  /** Left edge and width of each step. */
  span: (step: number) => { left: number; width: number };
  feather: number;
}) {
  const down = rise.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  const up = rise.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] });
  return (
    <>
      {STEPS.map((i) => {
        const { left, width } = span(i);
        const h = height - (i * feather) / STEPS.length;
        return (
          <Animated.View
            key={i}
            style={[styles.window, { left, width, height: h, opacity: 1 / (STEPS.length - i), transform: [{ translateY: down }] }]}
          >
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: up }] }]}>
              <Picture source={FIRST_COLOUR} style={{ bottom: 0, left: -left, width: screenWidth, height: COLOUR_KEEP * tile }} />
            </Animated.View>
          </Animated.View>
        );
      })}
    </>
  );
}

interface Props {
  width: number;
  height: number;
  /** Top of the logo and of the status text, which the art stays clear of. */
  logoTop: number;
  statusTop: number;
  opacity: Animated.Value;
  /** How far the colour has risen, 0 to 1. */
  rise: Animated.AnimatedInterpolation<number> | Animated.Value;
  /** How awake the well at the end of loading is, 0 to 1. */
  wake: Animated.Value;
}

/** The faded map behind the loading screen, with colour rising from the bottom. */
export const LoadingArt = memo(function LoadingArt({ width, height, logoTop, statusTop, opacity, rise, wake }: Props) {
  const { tile, landmark, colour, sides } = artLayout(width, height, statusTop);
  const firstHeight = TILE_HEIGHT * tile;
  const x = (units: number) => (units * width) / ART_WIDTH;
  const size = (w: number, h: number) => ({ width: w * landmark, height: h * landmark });
  const well = { left: x(308), bottom: 34 * landmark, ...size(60, 70) };
  const glowX = width * 0.62;
  const glowY = (statusTop + 90 - logoTop) / 2 + 40;

  return (
    <Animated.View
      style={[styles.fill, { opacity }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Picture source={FIRST_FADED} style={{ left: 0, bottom: 0, width, height: firstHeight }} />
      <Picture source={REPEAT_FADED} style={{ left: 0, bottom: firstHeight, width, height: REPEAT_KEEP * tile }} />
      <Picture source={MILL_FADED} style={{ left: x(16), top: 110 * landmark, ...size(100, 136) }} />
      <Picture source={GATE_FADED} style={{ left: x(250), top: 140 * landmark, ...size(112, 80) }} />
      <Picture source={WELL_FADED} style={well} />

      {/* Wrapped in Views: on web a bare svg paints under positioned siblings. */}
      <View style={[styles.wash, { height: height / 3 }]}>
        <Svg width={width} height={height / 3}>
          <Defs>
            <LinearGradient id="loadingWash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#B4D2BC" stopOpacity={0.15} />
              <Stop offset="1" stopColor="#B4D2BC" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={height / 3} fill="url(#loadingWash)" />
        </Svg>
      </View>
      <View style={{ position: 'absolute', left: width / 2 - glowX, top: height / 2 + 60 - glowY }}>
        <Svg width={glowX * 2} height={glowY * 2}>
          <Defs>
            <RadialGradient id="loadingGlow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0.62" stopColor={PAPER} stopOpacity={1} />
              <Stop offset="0.8" stopColor={PAPER} stopOpacity={0.75} />
              <Stop offset="1" stopColor={PAPER} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={glowX} cy={glowY} rx={glowX} ry={glowY} fill="url(#loadingGlow)" />
        </Svg>
      </View>

      <Colour rise={rise} height={colour} screenWidth={width} tile={tile} feather={FEATHER} span={() => ({ left: 0, width })} />
      {sides > 0 &&
        [false, true].map((right) => (
          <Colour
            key={String(right)}
            rise={rise}
            height={sides}
            screenWidth={width}
            tile={tile}
            feather={sides * 0.2}
            span={(i) => {
              const w = SIDE_WIDTH - (i * SIDE_FEATHER) / (STEPS.length - 1);
              return { left: right ? width - w : 0, width: w };
            }}
          />
        ))}

      <Animated.View
        style={[
          styles.well,
          well,
          { opacity: wake, transform: [{ scale: wake.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] },
        ]}
      >
        <Picture source={WELL_COLOUR} style={{ left: 0, top: 0, ...size(60, 70) }} />
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  picture: { position: 'absolute' },
  wash: { position: 'absolute', top: 0, left: 0, right: 0 },
  window: { position: 'absolute', bottom: 0, overflow: 'hidden' },
  well: { position: 'absolute', transformOrigin: '50% 100%' },
});
