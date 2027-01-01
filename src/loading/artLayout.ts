/**
 * Where the loading screen's map art goes. Art coordinates are the map's 390-wide
 * units; `scripts/make-loading-art.cjs` crops the tiles to the heights below.
 */
export const ART_WIDTH = 390;
export const TILE_HEIGHT = 700;
/** Bottom units of the repeat tile that are exported: covers screens up to 2.69 times as tall as wide. */
export const REPEAT_KEEP = 350;
/** Bottom units of the coloured tile that are exported. */
export const COLOUR_KEEP = 300;

/** Tallest the colour rises (a tablet); on phones the status text stops it sooner. */
const MAX_COLOUR = 220;
/** Clear paper kept between the status text's top and the colour: its line, then 24px. */
const STATUS_CLEARANCE = 44;
/** Below this there's too little room to read as colour, so it climbs the side margins too. */
const MIN_BAND = 60;
const SIDES_TOP = 400;

export interface ArtLayout {
  /** Art units to pixels for the tiles, which span the screen's width. */
  tile: number;
  /** The same for landmarks, capped so they don't look oversized on a tablet. */
  landmark: number;
  /** Full height of the colour along the bottom. */
  colour: number;
  /** Full height of the colour in the side margins; 0 when the bottom has room. */
  sides: number;
}

export function artLayout(width: number, height: number, statusTop: number): ArtLayout {
  const tile = width / ART_WIDTH;
  const colour = Math.min(MAX_COLOUR, Math.max(24, height - statusTop - STATUS_CLEARANCE));
  return {
    tile,
    landmark: Math.min(tile, 1.35),
    colour,
    sides: colour < MIN_BAND ? Math.max(0, height - SIDES_TOP) : 0,
  };
}
