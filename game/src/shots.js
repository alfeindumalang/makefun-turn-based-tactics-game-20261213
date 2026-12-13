// The screenshot scenes behind ?shot=start|mid|win|lose. Each one plays the real
// rules forward from a fresh battle, steered by an autopilot, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import {
  PHASE_WON, PHASE_LOST,
  aliveUnits, moveRange, attackableTargets, manhattan,
  attackUnit, endPlayerTurn, checkEnd,
} from './state.js';
import { SCREEN_PLAY, SCREEN_WON, SCREEN_LOST } from './render.js';

/** The tile in `unit`'s move range closest to the nearest foe (deterministic). */
function stepToward(game, unit) {
  const foes = aliveUnits(game, unit.side === 'player' ? 'enemy' : 'player');
  if (foes.length === 0) return null;
  let nearest = foes[0];
  let nearestDist = Infinity;
  for (const foe of foes) {
    const d = manhattan(unit.x, unit.y, foe.x, foe.y);
    if (d < nearestDist || (d === nearestDist && foe.id < nearest.id)) {
      nearestDist = d;
      nearest = foe;
    }
  }
  let best = null;
  let bestDist = Infinity;
  for (const tile of moveRange(game, unit).values()) {
    const d = manhattan(tile.x, tile.y, nearest.x, nearest.y);
    if (
      d < bestDist ||
      (d === bestDist && (best === null || tile.dist < best.dist)) ||
      (d === bestDist && best !== null && tile.dist === best.dist && (tile.y < best.y || (tile.y === best.y && tile.x < best.x)))
    ) {
      bestDist = d;
      best = tile;
    }
  }
  return best;
}

/** One player unit's turn, played well: strike when in range, else close in. */
export function autopilotUnit(game, unit) {
  if (!unit.alive) return;
  let targets = attackableTargets(game, unit);
  if (targets.length > 0) {
    attackUnit(game, unit, targets[0]);
    checkEnd(game);
    return;
  }
  if (!unit.moved) {
    const tile = stepToward(game, unit);
    if (tile !== null) {
      unit.x = tile.x;
      unit.y = tile.y;
      unit.moved = true;
    }
  }
  targets = attackableTargets(game, unit);
  if (targets.length > 0) {
    attackUnit(game, unit, targets[0]);
    checkEnd(game);
  }
}

/** A full player turn with the good autopilot, then the enemy phase. */
export function autopilotTurn(game) {
  const mine = aliveUnits(game, 'player').sort((a, b) => b.spd - a.spd || a.id - b.id);
  for (const unit of mine) {
    autopilotUnit(game, unit);
    if (game.phase === PHASE_WON || game.phase === PHASE_LOST) return;
  }
  if (game.phase === 'player') endPlayerTurn(game);
}

/** A full player turn played badly: walk at the hama, never strike. */
export function passiveTurn(game) {
  const mine = aliveUnits(game, 'player').sort((a, b) => b.spd - a.spd || a.id - b.id);
  for (const unit of mine) {
    if (!unit.moved) {
      const tile = stepToward(game, unit);
      if (tile !== null) {
        unit.x = tile.x;
        unit.y = tile.y;
        unit.moved = true;
      }
    }
  }
  if (game.phase === 'player') endPlayerTurn(game);
}

function selectAttacker(game) {
  const mine = aliveUnits(game, 'player');
  for (const u of mine) {
    if (!u.acted && attackableTargets(game, u).length > 0) {
      game.selectedId = u.id;
      game.cursor = { x: u.x, y: u.y };
      return;
    }
  }
  if (mine.length > 0) {
    game.selectedId = mine[0].id;
    game.cursor = { x: mine[0].x, y: mine[0].y };
  }
}

/**
 * Set `game` to the named scene (start, mid, win or lose) and return the screen
 * to draw over it. Any other name is the start scene.
 */
export function stageShot(name, game) {
  if (name === 'mid') {
    for (let round = 0; round < 3 && game.phase === 'player'; round += 1) autopilotTurn(game);
    selectAttacker(game);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    for (let round = 0; round < 40 && game.phase === 'player'; round += 1) autopilotTurn(game);
    return { screen: game.phase === PHASE_WON ? SCREEN_WON : SCREEN_PLAY };
  }
  if (name === 'lose') {
    for (let round = 0; round < 40 && game.phase === 'player'; round += 1) passiveTurn(game);
    return { screen: game.phase === PHASE_LOST ? SCREEN_LOST : SCREEN_PLAY };
  }
  const first = aliveUnits(game, 'player')[0];
  if (first !== undefined) {
    game.selectedId = first.id;
    game.cursor = { x: first.x, y: first.y };
  }
  return { screen: SCREEN_PLAY };
}
