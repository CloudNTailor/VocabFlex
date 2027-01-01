/** Palette from the journey mockups; navy and background carry over from the original app. */
export const colors = {
  navy: '#28376B',
  background: '#EFF2F1',
  sheet: '#FBFBFB',
  white: '#FFFFFF',
  muted: '#525252',
  body: '#3A4670',
  /** Teal from the logo, darkened: graphics, fills, toggles and icons. */
  accent: '#1F93A6',
  /** Darker still, for text. */
  ink: '#0F5F6C',
  mint: '#97D8C4',
  mintPale: '#CDEEE3',
  mintInk: '#1A5A45',
  tile: '#F1F5F7',
  tileShadow: '#DCE4E8',
  track: '#D9E1E3',
  divider: '#EEF1F2',
  danger: '#D21F3C',
  dangerInk: '#B8223A',
  heart: '#FF7A7A',
  heartEdge: '#E0485A',
  gold: '#F4B942',
  goldDark: '#C98A12',
  /** Cream pill with a tan rim: the map HUD. */
  cream: '#FFF6E2',
  creamRim: '#EBD6AC',
  trail: '#D9532F',
  meadow: '#97BC4E',
  grass: '#CFEBB8',
  scrim: 'rgba(40,55,107,0.55)',
};

/** The two highlight pills in assets/images/logo.png, sampled from their solid pixels. */
export const LOGO_TURQUOISE = '#30AEC1';
export const LOGO_CORAL = '#FC7B79';
/** The loading screen's paper; keep in step with the splash backgroundColor in app.json. */
export const PAPER = '#F3EFE2';

/**
 * Button roles. `edge` is the raised lower edge; outlined roles also use it as
 * their border. Turquoise goes on, coral gives something, coral outline costs.
 */
export const BUTTONS = {
  primary: { fill: LOGO_TURQUOISE, edge: '#1D7886', ink: '#0E2A30', pressed: '#2A9EB0', outlined: false },
  secondary: { fill: '#FFFBF0', edge: '#1F93A6', ink: '#0F5F6C', pressed: '#E3F4F6', outlined: true },
  costly: { fill: '#FFFBF0', edge: '#C4514E', ink: '#A83432', pressed: '#FFEDEB', outlined: true },
  ad: { fill: LOGO_CORAL, edge: '#C4514E', ink: '#0E2A30', pressed: '#EC6A68', outlined: false },
  destructive: { fill: '#B8223A', edge: '#861628', ink: '#FFFFFF', pressed: '#9C1C31', outlined: false },
} as const;

export const BUTTON_LINK = { ink: '#0F5F6C', pressed: 'rgba(48,174,193,0.14)' };

export const BUTTON_DISABLED = { fill: '#DCE3E5', edge: '#C5CFD2', ink: '#566268' };

/** The "-1 heart" chip on buttons that cost one. */
export const HEART_CHIP = { fill: '#FFE3E1', ink: '#A83432', disabledFill: '#EEF2F3' };

/** Round buttons: pause, hint, settings and back. */
export const CIRCLE_BUTTON = {
  fill: '#FFFBF0',
  rim: '#EBD6AC',
  edge: '#D2B57E',
  pressed: '#F6EBCF',
  ink: '#0F5F6C',
  disabledInk: '#7C898E',
  badge: '#F4B942',
  badgeInk: '#28376B',
  disabledBadge: '#C5CFD2',
  disabledBadgeInk: '#0E2A30',
};

/** The gem, its meter on the hint button and the bonus-word reactions. */
export const GEM = {
  fill: '#7B5FC0',
  facet: '#C3AEF0',
  outline: '#4E3590',
  meter: '#D9CBF7',
  paidBubble: '#F1EBFD',
  addedRim: '#8C9AA0',
  knownBubble: '#E1E7E9',
  emptyTrack: '#D9E1E3',
  spentFill: '#C5CFD2',
};

/** Boss node colour. Still undecided, so it is kept in this one place. */
export const BOSS_NODE = { light: '#C3AEF0', mid: '#9B7FDB', dark: '#6B4BB0' };

/** Fill and edge of found-word pills, used in turn. */
export const FOUND_PALETTE = [
  { fill: '#BDEAF1', edge: '#1F93A6' },
  { fill: '#FFD0D0', edge: '#E0485A' },
  { fill: '#FCE3A6', edge: '#C98A12' },
  { fill: '#D9F2C4', edge: '#5F9C35' },
  { fill: '#E4D8FA', edge: '#7B5FC0' },
  { fill: '#FFD9BF', edge: '#D9692F' },
];

/** Choices for the drag-selection colour; all dark enough for white letters. */
export const PENCIL_COLORS = ['#0F5F6C', '#E0485A', '#C98A12', '#2E8B6B', '#4059AD', '#D9692F', '#7B5FC0', '#C74A86'];
