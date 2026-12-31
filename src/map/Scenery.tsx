import React, { memo } from 'react';
import { parse, SvgAst } from 'react-native-svg';
import * as art from './art';
import { Landmark, TILE_HEIGHT, MAP_WIDTH } from './geometry';

/**
 * The scenery layer. Everything here is decoration behind the nodes, so it can
 * be replaced with painted raster tiles (390x700 per band) without touching
 * the rest of the map.
 */
export type Variant = 'Full' | 'Faded';

const cache = new Map<keyof typeof art, ReturnType<typeof parse>>();
/** Parsed once per app run, so returning to the map doesn't re-parse. */
function ast(key: keyof typeof art) {
  if (!cache.has(key)) cache.set(key, parse(art[key]));
  return cache.get(key)!;
}

/** One 700-unit band. Drawn with a unit of bleed so neighbours don't show a seam. */
export const SceneryTile = memo(function SceneryTile({ index, variant, scale }: { index: number; variant: Variant; scale: number }) {
  return (
    <SvgAst
      ast={ast(`${index === 0 ? 'first' : 'repeat'}${variant}`)}
      override={{
        width: MAP_WIDTH * scale,
        height: (TILE_HEIGHT + 2) * scale,
        viewBox: `0 -1 ${MAP_WIDTH} ${TILE_HEIGHT + 2}`,
        preserveAspectRatio: 'none',
      }}
    />
  );
});

/** Art boxes as generated: [left, top, width, height] around the base point. */
export const LANDMARK_BOX = {
  well: [-30, -58, 60, 70],
  mill: [-50, -122, 100, 136],
  gate: [-56, -70, 112, 80],
} as const;

export const LandmarkArt = memo(function LandmarkArt({ kind, variant, scale }: { kind: Landmark['kind']; variant: Variant; scale: number }) {
  const [, , width, height] = LANDMARK_BOX[kind];
  return <SvgAst ast={ast(`${kind}${variant}`)} override={{ width: width * scale, height: height * scale }} />;
});
