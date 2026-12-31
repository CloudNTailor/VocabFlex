import { isBossLevel } from '../game/levels';

/**
 * Map layout in design units (390 wide). World y is 0 at level 1 and decreases
 * going up, 100 per level, so the map can grow without end.
 */
export const MAP_WIDTH = 390;
/** Height of one scenery tile; the path's x positions repeat at the same period. */
export const TILE_HEIGHT = 700;
/** World y of the bottom of the map (below level 1). */
export const MAP_BOTTOM = 180;
/** Locked levels visible above the current one. */
export const LEVELS_AHEAD = 20;
/** The colour front sits this far above the current node. */
export const FRONT_LEAD = 70;

const XS = [195, 120, 90, 150, 240, 300, 270];

export const nodeX = (level: number) => XS[(level - 1) % XS.length];
export const nodeY = (level: number) => -(level - 1) * 100;

/** Tile 0 is the bottom one, holding level 1. */
export const tileTop = (index: number) => MAP_BOTTOM - TILE_HEIGHT * (index + 1);

export function roadSegment(level: number, dx = 0, dy = 0): string {
  const x0 = nodeX(level) + dx;
  const y0 = nodeY(level) + dy;
  const x1 = nodeX(level + 1) + dx;
  const y1 = nodeY(level + 1) + dy;
  return `M${x0} ${y0} C${x0} ${y0 - 50} ${x1} ${y1 + 50} ${x1} ${y1}`;
}

export type NodeState = 'done' | 'cur' | 'next' | 'lock' | 'boss';

export function nodeState(level: number, current: number): NodeState {
  if (level < current) return 'done';
  if (level === current) return 'cur';
  if (isBossLevel(level)) return 'boss';
  return level - current <= 2 ? 'next' : 'lock';
}

export type LandmarkKind = 'well' | 'mill' | 'gate';

export interface Landmark {
  level: number;
  kind: LandmarkKind;
  x: number;
  y: number;
}

/** Every 5th level has a landmark: a gate across the road at each 10th, else a well or mill beside it. */
export function landmarkAt(level: number): Landmark | null {
  if (level % 5 !== 0) return null;
  if (level % 10 === 0) {
    // Just up the road from the node: find where the curve has risen 42 units.
    const y = nodeY(level) - 42;
    let x = nodeX(level);
    for (let t = 0; t <= 1; t += 0.01) {
      const u = 1 - t;
      const bezier = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      const py = bezier(nodeY(level), nodeY(level) - 50, nodeY(level + 1) + 50, nodeY(level + 1));
      x = bezier(nodeX(level), nodeX(level), nodeX(level + 1), nodeX(level + 1));
      if (py <= y) break;
    }
    return { level, kind: 'gate', x, y };
  }
  return { level, kind: level % 20 === 5 ? 'well' : 'mill', x: nodeX(level) > 195 ? 56 : 336, y: nodeY(level) + 20 };
}
