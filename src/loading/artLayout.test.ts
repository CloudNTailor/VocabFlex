import { describe, expect, it } from 'vitest';
import { artLayout, COLOUR_KEEP, REPEAT_KEEP, TILE_HEIGHT } from './artLayout';

/** The status text's top, as LoadingScreen places it. */
function statusTop(width: number, height: number) {
  const tablet = Math.min(width, height) >= 600;
  const logo = tablet ? 280 : Math.min(210, Math.round(width * 0.65));
  return height / 2 + logo / 2 + 14 + 52 + 12 + (tablet ? 28 : 21) + 12;
}
const layout = (w: number, h: number) => artLayout(w, h, statusTop(w, h));
const SCREENS = [[320, 568], [360, 640], [360, 800], [390, 844], [430, 932], [384, 1000], [768, 1024], [800, 1280], [1024, 1366]];

describe('artLayout', () => {
  it('stops the colour below the status text', () => {
    expect(layout(390, 844).colour).toBe(162);
    expect(layout(768, 1024).colour).toBe(210);
    expect(layout(800, 1280).colour).toBe(220);
    expect(layout(390, 844).sides).toBe(0);
  });

  it('climbs the side margins when the bottom has no room', () => {
    expect(layout(320, 568).sides).toBe(168);
  });

  it('never needs more of a tile than was exported', () => {
    for (const [w, h] of SCREENS) {
      const { tile, colour, sides } = layout(w, h);
      expect(Math.max(colour, sides)).toBeLessThanOrEqual(COLOUR_KEEP * tile);
      expect(h).toBeLessThanOrEqual((TILE_HEIGHT + REPEAT_KEEP) * tile);
    }
  });
});
