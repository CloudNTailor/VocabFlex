import React, { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';
import { MAP_WIDTH, nodeY, roadSegment } from './geometry';

/** Room above and below the two nodes for the stroke. */
export const TRAIL_PAD = 8;

/** The dashed line marking road already walked, from `level` to the next one. */
export const TrailSegment = memo(function TrailSegment({ level, scale }: { level: number; scale: number }) {
  const height = 100 + TRAIL_PAD * 2;
  return (
    <Svg width={MAP_WIDTH * scale} height={height * scale} viewBox={`0 0 ${MAP_WIDTH} ${height}`}>
      <Path
        d={roadSegment(level, 0, TRAIL_PAD - nodeY(level + 1))}
        fill="none"
        stroke={colors.trail}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray="8 14"
      />
    </Svg>
  );
});
