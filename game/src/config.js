// Every tuning number, colour and unit type in one place. The board is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const COLS = 10;
export const ROWS = 8;
export const TILE = 78;
export const BOARD_X = 24;
export const BOARD_Y = 80;
export const SIDEBAR_X = 824;
export const SIDEBAR_W = 432;
export const TOPBAR_H = 72;

/** Default seed: the same seed always gives the same game. */
export const DEFAULT_SEED = 20261213;

/** Tiles no unit may enter: batu (rock), pohon kelapa (palm) and parit (ditch). */
export const OBSTACLES = [
  { x: 4, y: 2, kind: 'batu' },
  { x: 5, y: 5, kind: 'batu' },
  { x: 4, y: 6, kind: 'pohon' },
  { x: 6, y: 1, kind: 'pohon' },
  { x: 3, y: 3, kind: 'parit' },
  { x: 7, y: 6, kind: 'parit' },
];

/**
 * Unit types. move = tiles per turn, range = Manhattan attack distance,
 * spd = turn-order priority (higher acts first in the order list).
 */
export const UNIT_TYPES = {
  pendekar: { name: 'Pendekar Padi', hp: 14, atk: 5, move: 3, range: 1, spd: 6, side: 'player' },
  pemanah: { name: 'Pemanah Bambu', hp: 9, atk: 4, move: 2, range: 3, spd: 7, side: 'player' },
  penjaga: { name: 'Penjaga Lumbung', hp: 20, atk: 3, move: 2, range: 1, spd: 4, side: 'player' },
  tikus: { name: 'Tikus Sawah', hp: 8, atk: 3, move: 3, range: 1, spd: 6, side: 'enemy' },
  wereng: { name: 'Wereng', hp: 6, atk: 2, move: 2, range: 2, spd: 8, side: 'enemy' },
  belalang: { name: 'Belalang Raja', hp: 16, atk: 5, move: 2, range: 1, spd: 5, side: 'enemy' },
};

/** Starting squares: [kind, x, y]. Players hold the west side, hama the east. */
export const PLAYER_SPAWNS = [
  ['pendekar', 1, 2],
  ['pendekar', 1, 5],
  ['pemanah', 0, 1],
  ['pemanah', 0, 6],
  ['penjaga', 1, 3],
];

export const ENEMY_SPAWNS = [
  ['tikus', 8, 1],
  ['tikus', 9, 3],
  ['tikus', 8, 6],
  ['wereng', 9, 2],
  ['wereng', 9, 5],
  ['belalang', 9, 4],
];

export const PALETTE = {
  backdrop: '#101c10',
  topbar: '#1d2f1a',
  sawahLight: '#7fae4e',
  sawahDark: '#74a245',
  sawahEdge: '#5d8a37',
  obstacle: '#6b5a44',
  water: '#4d8fb5',
  player: '#2f7fe0',
  playerDark: '#1d5cb0',
  enemy: '#d84a35',
  enemyDark: '#a82f1f',
  move: 'rgba(47, 127, 224, 0.45)',
  attack: 'rgba(216, 74, 53, 0.55)',
  cursor: '#ffffff',
  selected: '#ffd94d',
  panel: '#22351f',
  panelEdge: '#3c5a36',
  text: '#f2f5e9',
  muted: '#b9c8a8',
  gold: '#ffd94d',
  log: '#d8e2c8',
};

export const FONT = '"DejaVu Sans", sans-serif';
