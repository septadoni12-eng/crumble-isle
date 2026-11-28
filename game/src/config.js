// Every number Crumble Isle is tuned by, in one place: the island's size, its block kinds and
// palette, how the strider moves and reaches, when the rim falls and what a run scores.
// Tiles are the unit of length; seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is letterboxed to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The island, in tiles: wide enough to read as a place, tall enough to bury gems and a core. */
export const WORLD = { width: 64, height: 40, surface: 10 };

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const ORE = 6;
export const HEART = 7;

/**
 * Every block kind: its name, whether it is solid and mineable, how long mining takes (seconds),
 * what it leaves in the inventory, and three shades the renderer varies tile by tile.
 * The Heartstone is the island's anchor: solid, unbreakable, and the root of the support check.
 */
export const BLOCKS = [
  { name: 'air', solid: false, mineable: false, hardness: 0, drop: AIR, shades: [] },
  { name: 'grass', solid: true, mineable: true, hardness: 0.26, drop: DIRT, shades: ['#7fa04a', '#6d8f3e', '#8cae54'] },
  { name: 'dirt', solid: true, mineable: true, hardness: 0.3, drop: DIRT, shades: ['#7a5237', '#6d4830', '#86593c'] },
  { name: 'stone', solid: true, mineable: true, hardness: 0.55, drop: STONE, shades: ['#66616f', '#5a5663', '#716b7a'] },
  { name: 'wood', solid: true, mineable: true, hardness: 0.4, drop: WOOD, shades: ['#6f4a2e', '#5f3f26', '#7d5536'] },
  { name: 'leaves', solid: true, mineable: true, hardness: 0.14, drop: LEAVES, shades: ['#3d6b48', '#345c3e', '#4a7a52'] },
  { name: 'sungem', solid: true, mineable: true, hardness: 0.7, drop: ORE, shades: ['#66616f', '#5a5663', '#716b7a'] },
  { name: 'heartstone', solid: true, mineable: false, hardness: Infinity, drop: AIR, shades: ['#2a2233', '#241d2c', '#332a3f'] },
];

/** The blocks the hotbar offers, in order (keys 1 to 4 and the wheel). */
export const HOTBAR = [DIRT, STONE, WOOD, LEAVES];

/** What the strider starts out carrying: enough to build a first scaffold. */
export const START_INVENTORY = { [DIRT]: 10, [STONE]: 4, [WOOD]: 2, [LEAVES]: 0 };

/** The strider's body (tiles) and motion (tiles per second). */
export const PLAYER = { width: 0.72, height: 1.7, speed: 5.4, jump: 11.6, gravity: 30, reach: 5.2, coyote: 0.09 };

/**
 * The crumble: the first ring falls after `first` seconds, each later ring sooner (the interval
 * shrinks by `shrink` per second of play, never below `min`), and the last `warn` seconds before a
 * ring goes are a rumble warning.
 */
export const CRUMBLE = { first: 16, min: 5, shrink: 0.18, warn: 1.6 };

/** How many sun-gems win the run, and how many hearts the void may take. */
export const GEMS_GOAL = 8;
export const HEARTS = 3;

/** Scoring: a sun-gem, a placed block, and the win's shrinking time bonus. */
export const SCORE = { gem: 100, place: 5, timeBonusBase: 480, timeBonusRate: 3 };

/** The dusk palette the whole scene is mixed from. */
export const SKY = {
  top: '#120f24',
  upper: '#2a1b3d',
  lower: '#5f2c47',
  horizon: '#d4744a',
  glow: '#ffb066',
  star: '#ffe8c4',
  islet: '#241a31',
  isletFar: '#2e2140',
};
