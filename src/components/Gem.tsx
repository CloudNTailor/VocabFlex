import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { GEM } from '../theme/colors';

const BODY = 'M5 2 H15 L19 7.5 L10 18.5 L1 7.5 Z';

/** The faceted diamond. `outlined` adds a white edge for turquoise backgrounds. */
export function Gem({ size, outlined }: { size: number; outlined?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="-1 -1 22 22">
      {/* Drawn underneath, so half of the stroke shows: 1.5px at button size. */}
      {outlined && <Path d={BODY} fill={GEM.fill} stroke="#FFFFFF" strokeWidth={60 / size + 1.4} strokeLinejoin="round" />}
      <Path d={BODY} fill={GEM.fill} />
      <Path d="M5 2 H15 L19 7.5 H1 Z" fill={GEM.facet} />
      <Path d="M1 7.5 H19 M7 2 L6 7.5 L10 18.5 L14 7.5 L13 2" fill="none" stroke={GEM.outline} strokeWidth={1} strokeLinejoin="round" opacity={0.55} />
      <Path d={BODY} fill="none" stroke={GEM.outline} strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
}
