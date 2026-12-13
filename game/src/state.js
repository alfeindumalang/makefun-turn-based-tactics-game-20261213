// The whole game state and its rules: no drawing, no input. A game is a plain
// object, so the autopilot (shots.js), the enemy AI and the human player all drive
// the same functions, and the same seed always replays the same battle.
import { COLS, ROWS, OBSTACLES, UNIT_TYPES, PLAYER_SPAWNS, ENEMY_SPAWNS } from './config.js';
import { createRandom } from './random.js';

export const PHASE_PLAYER = 'player';
export const PHASE_ENEMY = 'enemy';
export const PHASE_WON = 'won';
export const PHASE_LOST = 'lost';

let nextUnitId = 1;

function makeUnit(kind, x, y) {
  const type = UNIT_TYPES[kind];
  return {
    id: nextUnitId,
    kind,
    name: type.name,
    side: type.side,
    x,
    y,
    hp: type.hp,
    maxHp: type.hp,
    atk: type.atk,
    move: type.move,
    range: type.range,
    spd: type.spd,
    moved: false,
    acted: false,
    alive: true,
  };
}

/** A fresh battle: players west, hama east, obstacles fixed, round 1, player's turn. */
export function createGame(seed) {
  nextUnitId = 1;
  const rng = createRandom(seed);
  const units = [];
  for (const [kind, x, y] of PLAYER_SPAWNS) units.push(makeUnit(kind, x, y));
  for (const [kind, x, y] of ENEMY_SPAWNS) units.push(makeUnit(kind, x, y));
  return {
    seed,
    rng,
    round: 1,
    phase: PHASE_PLAYER,
    units,
    log: [`Ronde 1 — Giliran pasukan tani. Kalahkan semua hama!`],
    selectedId: null,
    cursor: { x: 1, y: 3 },
    kills: 0,
    losses: 0,
  };
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

export function isObstacle(x, y) {
  return OBSTACLES.some((o) => o.x === x && o.y === y);
}

export function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

export function aliveUnits(game, side) {
  return game.units.filter((u) => u.alive && u.side === side);
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * Breadth-first reachable tiles for `unit` this turn: up to `unit.move` steps,
 * never through obstacles or other units. Returns a Map "x,y" -> {x, y, dist}.
 */
export function moveRange(game, unit) {
  const seen = new Map();
  const queue = [{ x: unit.x, y: unit.y, dist: 0 }];
  seen.set(`${unit.x},${unit.y}`, { x: unit.x, y: unit.y, dist: 0 });
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.dist >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (!inBounds(nx, ny) || seen.has(key) || isObstacle(nx, ny)) continue;
      if (unitAt(game, nx, ny) !== null) continue;
      seen.set(key, { x: nx, y: ny, dist: cur.dist + 1 });
      queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
    }
  }
  seen.delete(`${unit.x},${unit.y}`);
  return seen;
}

/** Enemies of `unit` within its attack range, weakest first (deterministic). */
export function attackableTargets(game, unit) {
  const foes = aliveUnits(game, unit.side === 'player' ? 'enemy' : 'player');
  return foes
    .filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= unit.range)
    .sort((a, b) => a.hp - b.hp || a.id - b.id);
}

/** Move `unit` onto a tile inside its move range. Returns true when it moved. */
export function moveUnit(game, unit, x, y) {
  if (unit.moved || !unit.alive) return false;
  const range = moveRange(game, unit);
  if (!range.has(`${x},${y}`)) return false;
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  return true;
}

/**
 * `attacker` strikes `target`: damage is atk plus a seeded 0..1 jitter, so the
 * same seed replays the same numbers. Returns the damage dealt.
 */
export function attackUnit(game, attacker, target) {
  if (attacker.acted || !attacker.alive || !target.alive) return 0;
  if (manhattan(attacker.x, attacker.y, target.x, target.y) > attacker.range) return 0;
  const damage = attacker.atk + Math.floor(game.rng() * 2);
  target.hp -= damage;
  attacker.acted = true;
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    if (target.side === 'enemy') game.kills += 1;
    else game.losses += 1;
    game.log.push(`${attacker.name} menumbangkan ${target.name}! (−${damage})`);
  } else {
    game.log.push(`${attacker.name} menyerang ${target.name} (−${damage}, sisa ${target.hp} HP)`);
  }
  if (game.log.length > 40) game.log.splice(0, game.log.length - 40);
  return damage;
}

/** Shortest path (BFS) from (sx,sy) to (tx,ty), avoiding obstacles and units. */
export function findPath(game, sx, sy, tx, ty) {
  const prev = new Map();
  const queue = [{ x: sx, y: sy }];
  prev.set(`${sx},${sy}`, null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (!inBounds(nx, ny) || prev.has(key) || isObstacle(nx, ny)) continue;
      if (unitAt(game, nx, ny) !== null && !(nx === tx && ny === ty)) continue;
      prev.set(key, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(`${tx},${ty}`)) return null;
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur !== null) {
    path.unshift(cur);
    cur = prev.get(`${cur.x},${cur.y}`);
  }
  return path;
}

/**
 * One enemy unit's turn: attack the weakest foe in range, else walk toward the
 * nearest foe (up to its move) and attack from there when possible.
 */
export function enemyTakeTurn(game, enemy) {
  if (!enemy.alive) return;
  let targets = attackableTargets(game, enemy);
  if (targets.length > 0) {
    attackUnit(game, enemy, targets[0]);
    return;
  }
  const foes = aliveUnits(game, 'player');
  if (foes.length === 0) return;
  let nearest = foes[0];
  let nearestDist = Infinity;
  for (const foe of foes) {
    const d = manhattan(enemy.x, enemy.y, foe.x, foe.y);
    if (d < nearestDist || (d === nearestDist && foe.id < nearest.id)) {
      nearestDist = d;
      nearest = foe;
    }
  }
  // Walk the shortest path, but stop on the closest free tile to the foe.
  const range = moveRange(game, enemy);
  let best = null;
  let bestDist = Infinity;
  for (const tile of range.values()) {
    const d = manhattan(tile.x, tile.y, nearest.x, nearest.y);
    if (d < bestDist || (d === bestDist && tile.dist < (best?.dist ?? Infinity))) {
      bestDist = d;
      best = tile;
    }
  }
  if (best !== null) {
    enemy.x = best.x;
    enemy.y = best.y;
    enemy.moved = true;
  }
  targets = attackableTargets(game, enemy);
  if (targets.length > 0) attackUnit(game, enemy, targets[0]);
}

/** Run the whole enemy phase, then hand the turn back to the player. */
export function runEnemyPhase(game) {
  game.phase = PHASE_ENEMY;
  game.selectedId = null;
  const enemies = aliveUnits(game, 'enemy').sort((a, b) => b.spd - a.spd || a.id - b.id);
  for (const enemy of enemies) {
    enemy.moved = false;
    enemy.acted = false;
  }
  for (const enemy of enemies) enemyTakeTurn(game, enemy);
  if (checkEnd(game)) return;
  game.round += 1;
  game.phase = PHASE_PLAYER;
  for (const u of aliveUnits(game, 'player')) {
    u.moved = false;
    u.acted = false;
  }
  game.log.push(`Ronde ${game.round} — Giliran pasukan tani.`);
  if (game.log.length > 40) game.log.splice(0, game.log.length - 40);
}

/** End the player's turn: run the enemy phase. */
export function endPlayerTurn(game) {
  if (game.phase !== PHASE_PLAYER) return;
  runEnemyPhase(game);
}

/** True when the battle is over; sets phase to won or lost. */
export function checkEnd(game) {
  if (aliveUnits(game, 'enemy').length === 0) {
    game.phase = PHASE_WON;
    game.log.push(`Menang! Sawah selamat di ronde ${game.round}.`);
    return true;
  }
  if (aliveUnits(game, 'player').length === 0) {
    game.phase = PHASE_LOST;
    game.log.push(`Kalah… hama menguasai sawah di ronde ${game.round}.`);
    return true;
  }
  return false;
}

/** Turn order for the sidebar: all living units, fastest first. */
export function turnOrder(game) {
  return game.units.filter((u) => u.alive).sort((a, b) => b.spd - a.spd || a.id - b.id);
}

export function selectedUnit(game) {
  return game.units.find((u) => u.id === game.selectedId && u.alive) ?? null;
}
