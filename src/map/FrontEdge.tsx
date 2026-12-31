import React, { memo } from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { seededRng } from '../game/rng';
import { MAP_WIDTH } from './geometry';

export const EDGE_HEIGHT = 100;
const MID = EDGE_HEIGHT / 2;

const wave = (x: number) => MID + 10 * Math.sin(0.03 * x + 1) + 5 * Math.sin(0.071 * x + 2);
const line = (offset: number) => {
  let d = `M-20 ${wave(-20) + offset}`;
  for (let x = -10; x <= 410; x += 10) d += ` L${x} ${wave(x) + offset}`;
  return d;
};

const rng = seededRng(11);
const between = (a: number, b: number) => a + rng() * (b - a);
const BLOBS = Array.from({ length: 46 }, (_, i) => ({
  x: (i / 45) * 410 - 10 + between(-8, 8),
  dy: between(-8, 12),
  rx: between(12, 28),
  ry: between(5, 11),
  opacity: between(0.2, 0.5),
}));
const SPARKLES = Array.from({ length: 6 }, (_, i) => ({ x: 30 + i * 62 + between(-14, 14), dy: -between(4, 16), r: between(4, 8) }));
const PETALS = Array.from({ length: 8 }, (_, i) => ({
  x: between(10, 380),
  dy: -between(4, 24),
  r: between(1.5, 3),
  color: ['#D4622F', '#8CBC42', '#F28CB1', '#FFE08A'][i % 4],
}));

/**
 * The watercolour edge where colour meets the faded world. It hides the straight
 * clip line underneath, standing in for the mockup's blurred mask.
 */
export const FrontEdge = memo(function FrontEdge({ scale }: { scale: number }) {
  return (
    <Svg width={MAP_WIDTH * scale} height={EDGE_HEIGHT * scale} viewBox={`0 0 ${MAP_WIDTH} ${EDGE_HEIGHT}`}>
      <Path d={line(0)} fill="none" stroke="#FFF9E8" strokeWidth={20} strokeOpacity={0.5} strokeLinecap="round" />
      {BLOBS.map((b, i) => (
        <Ellipse key={i} cx={b.x} cy={wave(b.x) * 0.4 + MID * 0.6 + b.dy} rx={b.rx} ry={b.ry} fill="#FFFCF0" opacity={b.opacity} />
      ))}
      <Path d={line(-5)} fill="none" stroke="#FFF9E8" strokeWidth={7} strokeOpacity={0.7} strokeLinecap="round" />
      <Path d={line(-7)} fill="none" stroke="#C9A86A" strokeWidth={1.5} strokeOpacity={0.35} />
      {SPARKLES.map(({ x, dy, r }, i) => {
        const y = wave(x) + dy;
        const k = r * 0.18;
        return (
          <Path
            key={i}
            d={`M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z`}
            fill="#FFF6C8"
          />
        );
      })}
      {PETALS.map((p, i) => (
        <Circle key={i} cx={p.x} cy={wave(p.x) + p.dy} r={p.r} fill={p.color} opacity={0.85} />
      ))}
    </Svg>
  );
});
