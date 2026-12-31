import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';

const HEART = 'M14 24 C4 17 1 12 1 7.5 A6.5 6.5 0 0 1 14 5 A6.5 6.5 0 0 1 27 7.5 C27 12 24 17 14 24 Z';

export function Heart({ size, variant = 'full', color }: { size: number; variant?: 'full' | 'empty' | 'next'; color?: string }) {
  return (
    <Svg width={size} height={(size * 26) / 28} viewBox="0 0 28 26">
      <Path
        d={HEART}
        fill={color ? color : variant === 'full' ? colors.heart : variant === 'next' ? '#FFE1E1' : 'none'}
        stroke={color ? color : variant === 'empty' ? '#AEB8BC' : colors.heartEdge}
        strokeWidth={2.2}
        strokeDasharray={variant === 'next' ? '3 2.5' : undefined}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export type IconName = 'gear' | 'globe' | 'pause' | 'back' | 'chevron' | 'play' | 'grid' | 'clock' | 'eye' | 'hidden' | 'check' | 'bulb';

/** Small line icons, all on a 24x24 base. */
export function Icon({ name, size = 24, color = colors.navy }: { name: IconName; size?: number; color?: string }) {
  const stroke = { stroke: color, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'gear' && (
        <>
          <Circle cx={12} cy={12} r={4} {...stroke} />
          <Path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.9 1.9M17.5 17.5l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.9-1.9M17.5 6.5l1.9-1.9" {...stroke} />
        </>
      )}
      {name === 'globe' && (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" {...stroke} />
        </>
      )}
      {name === 'pause' && (
        <>
          <Rect x={5} y={4} width={5} height={16} rx={2} fill={color} />
          <Rect x={14} y={4} width={5} height={16} rx={2} fill={color} />
        </>
      )}
      {name === 'bulb' && <Path d="M9 18h6M10 21.5h4M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.2.9 2V16h5.2v-.1c0-.8.3-1.5.9-2A6 6 0 0 0 12 3Z" {...stroke} />}
      {name === 'back' && <Path d="M15 4 L7 12 L15 20" {...stroke} />}
      {name === 'chevron' && <Path d="M9 5 L16 12 L9 19" {...stroke} />}
      {name === 'play' && <Path d="M6 4 L19 12 L6 20 Z" {...stroke} fill={color} />}
      {name === 'grid' && (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={3} {...stroke} />
          <Path d="M9 3v18M15 3v18M3 9h18M3 15h18" {...stroke} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={13} r={8} {...stroke} />
          <Path d="M12 9v4l2.5 2.5M9 2.5h6" {...stroke} />
        </>
      )}
      {(name === 'eye' || name === 'hidden') && (
        <>
          <Path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" {...stroke} />
          <Circle cx={12} cy={12} r={3} {...stroke} />
          {name === 'hidden' && <Path d="M4 20 L20 4" {...stroke} />}
        </>
      )}
      {name === 'check' && <Path d="M4 12 L10 18 L20 6" {...stroke} strokeWidth={4} />}
    </Svg>
  );
}
