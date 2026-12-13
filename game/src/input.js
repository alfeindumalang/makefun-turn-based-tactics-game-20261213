// Mouse and keyboard input: clicks on the board and the sidebar buttons, arrow
// keys to move the cursor, Enter to confirm, E to end the turn, R to restart.
// The game loop reads the queued actions each frame.
import { logicalPoint, tileAtPoint, END_TURN_RECT, RESTART_RECT } from './render.js';
import { unitAt, moveUnit, attackUnit, checkEnd } from './state.js';

export const ACTION_CONFIRM = 1;
export const ACTION_END_TURN = 2;
export const ACTION_RESTART = 4;
export const ACTION_CANCEL = 8;

function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function createInput(canvas, game) {
  let actions = 0;
  let lastClick = null;

  canvas.addEventListener('pointerdown', (event) => {
    const p = logicalPoint(canvas, event.clientX, event.clientY);
    if (inRect(p.x, p.y, END_TURN_RECT)) {
      actions |= ACTION_END_TURN;
      return;
    }
    if (inRect(p.x, p.y, RESTART_RECT)) {
      actions |= ACTION_RESTART;
      return;
    }
    const tile = tileAtPoint(p.x, p.y);
    if (tile !== null) {
      game.cursor = tile;
      lastClick = tile;
      actions |= ACTION_CONFIRM;
    } else {
      // A click anywhere else on the title / end overlays confirms.
      actions |= ACTION_CONFIRM;
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const c = game.cursor;
    if (event.key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
    else if (event.key === 'ArrowRight') c.x = Math.min(9, c.x + 1);
    else if (event.key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
    else if (event.key === 'ArrowDown') c.y = Math.min(7, c.y + 1);
    else if (event.key === 'Enter' || event.key === ' ') {
      lastClick = { ...c };
      actions |= ACTION_CONFIRM;
    } else if (event.key === 'e' || event.key === 'E') actions |= ACTION_END_TURN;
    else if (event.key === 'r' || event.key === 'R') actions |= ACTION_RESTART;
    else if (event.key === 'Escape') actions |= ACTION_CANCEL;
    else if (event.key === 'Tab') {
      event.preventDefault();
      const mine = game.units.filter((u) => u.alive && u.side === 'player');
      if (mine.length > 0) {
        const idx = mine.findIndex((u) => u.id === game.selectedId);
        const next = mine[(idx + 1) % mine.length];
        game.selectedId = next.id;
        game.cursor = { x: next.x, y: next.y };
      }
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const click = lastClick;
      lastClick = null;
      return click;
    },
  };
}

/** Resolve one confirm click/tile: select, move or attack, in that order. */
export function resolveClick(game, tile) {
  if (tile === null || game.phase !== 'player') return;
  const clicked = unitAt(game, tile.x, tile.y);
  const selected = game.units.find((u) => u.id === game.selectedId && u.alive) ?? null;
  if (clicked !== null && clicked.side === 'player') {
    game.selectedId = clicked.id;
    return;
  }
  if (selected !== null) {
    if (clicked !== null && clicked.side === 'enemy' && !selected.acted) {
      attackUnit(game, selected, clicked);
      checkEnd(game);
      return;
    }
    if (clicked === null && !selected.moved) {
      moveUnit(game, selected, tile.x, tile.y);
    }
  }
}
