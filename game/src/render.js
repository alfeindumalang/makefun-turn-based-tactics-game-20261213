// Everything drawn on the one canvas: the sawah board, move and attack ranges,
// the units, the sidebar (turn order, unit card, log, buttons) and the title /
// win / lose overlays. The playfield is a fixed 1280x720 logical area.
import {
  FIELD, COLS, ROWS, TILE, BOARD_X, BOARD_Y, SIDEBAR_X, SIDEBAR_W, TOPBAR_H,
  OBSTACLES, PALETTE, FONT,
} from './config.js';
import {
  PHASE_PLAYER, PHASE_ENEMY, PHASE_WON, PHASE_LOST,
  moveRange, attackableTargets, aliveUnits, turnOrder, selectedUnit, unitAt, isObstacle,
} from './state.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

/** Sidebar buttons, in logical coordinates; input.js reads the same rects. */
export const END_TURN_RECT = { x: SIDEBAR_X + 16, y: 624, w: SIDEBAR_W - 32, h: 36 };
export const RESTART_RECT = { x: SIDEBAR_X + 16, y: 664, w: SIDEBAR_W - 32, h: 32 };

/** Padi tufts sprinkled on empty tiles: fixed positions from a fixed seed. */
const TUFTS = (() => {
  const rng = createRandom(777);
  const tufts = [];
  const blocked = new Set(OBSTACLES.map((o) => `${o.x},${o.y}`));
  for (let x = 0; x < COLS; x += 1) {
    for (let y = 0; y < ROWS; y += 1) {
      if (blocked.has(`${x},${y}`)) continue;
      if (rng() < 0.45) tufts.push({ x, y, ox: 8 + rng() * 50, oy: 10 + rng() * 46, h: 8 + rng() * 8 });
    }
  }
  return tufts;
})();

function tileRect(x, y) {
  return { x: BOARD_X + x * TILE, y: BOARD_Y + y * TILE, w: TILE, h: TILE };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The little pictogram inside each unit token, drawn with plain canvas paths. */
function drawUnitIcon(ctx, kind, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'pendekar') {
    // A parang: diagonal blade with a hilt.
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.5, cy + s * 0.45);
    ctx.lineTo(cx + s * 0.35, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.5, cy - s * 0.15);
    ctx.lineTo(cx - s * 0.25, cy + s * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.35, cy + s * 0.35);
    ctx.lineTo(cx - s * 0.6, cy + s * 0.6);
    ctx.stroke();
  } else if (kind === 'pemanah') {
    // A bow with an arrow.
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.5, -Math.PI * 0.35, Math.PI * 0.35, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, cy - s * 0.25);
    ctx.lineTo(cx + s * 0.55, cy + s * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.35, cy + s * 0.1);
    ctx.lineTo(cx + s * 0.55, cy + s * 0.25);
    ctx.lineTo(cx + s * 0.3, cy + s * 0.35);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'penjaga') {
    // A shield.
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.5);
    ctx.lineTo(cx + s * 0.45, cy - s * 0.3);
    ctx.lineTo(cx + s * 0.4, cy + s * 0.2);
    ctx.quadraticCurveTo(cx + s * 0.3, cy + s * 0.55, cx, cy + s * 0.55);
    ctx.quadraticCurveTo(cx - s * 0.3, cy + s * 0.55, cx - s * 0.4, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.45, cy - s * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'tikus') {
    // A rat: round head, two ears, a tail.
    ctx.beginPath();
    ctx.arc(cx - s * 0.3, cy - s * 0.3, s * 0.2, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.3, cy - s * 0.3, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.05, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.35, cy + s * 0.3);
    ctx.quadraticCurveTo(cx + s * 0.7, cy + s * 0.5, cx + s * 0.45, cy + s * 0.75);
    ctx.stroke();
  } else if (kind === 'wereng') {
    // A planthopper: oval body, wing line, six legs.
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.42, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.4, cy);
    ctx.lineTo(cx + s * 0.4, cy);
    ctx.stroke();
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * s * 0.2, cy + s * 0.2);
      ctx.lineTo(cx + i * s * 0.3, cy + s * 0.5);
      ctx.stroke();
    }
  } else {
    // Belalang Raja: a grasshopper, diamond body and long hind legs.
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.5);
    ctx.lineTo(cx + s * 0.4, cy);
    ctx.lineTo(cx, cy + s * 0.45);
    ctx.lineTo(cx - s * 0.4, cy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.1, cy + s * 0.1);
    ctx.lineTo(cx - s * 0.55, cy - s * 0.35);
    ctx.lineTo(cx - s * 0.7, cy + s * 0.15);
    ctx.moveTo(cx + s * 0.1, cy + s * 0.1);
    ctx.lineTo(cx + s * 0.55, cy - s * 0.35);
    ctx.lineTo(cx + s * 0.7, cy + s * 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawObstacle(ctx, kind, x, y) {
  const r = tileRect(x, y);
  const cx = r.x + TILE / 2;
  const cy = r.y + TILE / 2;
  ctx.save();
  if (kind === 'batu') {
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a89e8d';
    ctx.beginPath();
    ctx.ellipse(cx - 6, cy + 2, 14, 9, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'pohon') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(cx - 4, cy - 2, 8, 26);
    ctx.fillStyle = '#3f8f3a';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 16, cy - 8 + Math.sin(a) * 8, 16, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#57a84e';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.water;
    roundRect(ctx, r.x + 6, r.y + 6, TILE - 12, TILE - 12, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x + 18, r.y + 26);
    ctx.quadraticCurveTo(r.x + 39, r.y + 20, r.x + 60, r.y + 26);
    ctx.moveTo(r.x + 18, r.y + 50);
    ctx.quadraticCurveTo(r.x + 39, r.y + 44, r.x + 60, r.y + 50);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoard(ctx, game) {
  for (let x = 0; x < COLS; x += 1) {
    for (let y = 0; y < ROWS; y += 1) {
      const r = tileRect(x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.sawahLight : PALETTE.sawahDark;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
  }
  // Padi tufts on empty tiles.
  ctx.strokeStyle = '#5d8a37';
  ctx.lineWidth = 2;
  for (const t of TUFTS) {
    if (unitAt(game, t.x, t.y) !== null) continue;
    const bx = BOARD_X + t.x * TILE + t.ox;
    const by = BOARD_Y + t.y * TILE + t.oy;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 3, by - t.h);
    ctx.moveTo(bx + 3, by);
    ctx.lineTo(bx + 5, by - t.h);
    ctx.moveTo(bx + 6, by);
    ctx.lineTo(bx + 9, by - t.h * 0.8);
    ctx.stroke();
  }
  for (const o of OBSTACLES) drawObstacle(ctx, o.kind, o.x, o.y);
  // Grid lines.
  ctx.strokeStyle = PALETTE.sawahEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x += 1) {
    ctx.moveTo(BOARD_X + x * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y += 1) {
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE);
  }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.sawahEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
}

function drawRanges(ctx, game) {
  const sel = selectedUnit(game);
  if (sel === null || game.phase !== PHASE_PLAYER) return;
  if (!sel.moved) {
    ctx.fillStyle = PALETTE.move;
    for (const tile of moveRange(game, sel).values()) {
      const r = tileRect(tile.x, tile.y);
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }
  }
  if (!sel.acted) {
    ctx.fillStyle = PALETTE.attack;
    for (const foe of attackableTargets(game, sel)) {
      const r = tileRect(foe.x, foe.y);
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }
    // Attack range ring around the unit when it cannot reach a foe yet.
    ctx.strokeStyle = 'rgba(216, 74, 53, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(
      BOARD_X + (sel.x + 0.5) * TILE,
      BOARD_Y + (sel.y + 0.5) * TILE,
      sel.range * TILE + TILE / 2 - 6,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawUnits(ctx, game) {
  for (const u of game.units) {
    if (!u.alive) continue;
    const cx = BOARD_X + (u.x + 0.5) * TILE;
    const cy = BOARD_Y + (u.y + 0.5) * TILE;
    const isSel = game.selectedId === u.id;
    const isPlayer = u.side === 'player';
    // HP bar.
    const barW = 54;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cx - barW / 2, cy - 40, barW, 8);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#7ed957' : '#ff5a3c';
    ctx.fillRect(cx - barW / 2, cy - 40, barW * (u.hp / u.maxHp), 8);
    // Token.
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fillStyle = isPlayer ? PALETTE.player : PALETTE.enemy;
    ctx.fill();
    ctx.lineWidth = isSel ? 5 : 3;
    ctx.strokeStyle = isSel ? PALETTE.selected : isPlayer ? PALETTE.playerDark : PALETTE.enemyDark;
    ctx.stroke();
    drawUnitIcon(ctx, u.kind, cx, cy, 34, '#ffffff');
    // Used-up marker: a dim veil once the unit moved and attacked.
    if (u.moved && u.acted && game.phase === PHASE_PLAYER) {
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fill();
    }
    // Name + HP under the token: one short line, so neighbours never collide.
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 3;
    ctx.fillText(`${u.hp}/${u.maxHp} HP`, cx, cy + 46);
    ctx.shadowBlur = 0;
  }
  // Cursor tile.
  const cur = tileRect(game.cursor.x, game.cursor.y);
  ctx.strokeStyle = PALETTE.cursor;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(cur.x + 3, cur.y + 3, cur.w - 6, cur.h - 6);
  ctx.setLineDash([]);
}

function drawTopbar(ctx, game) {
  ctx.fillStyle = PALETTE.topbar;
  ctx.fillRect(0, 0, FIELD.width, TOPBAR_H);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('PERANG PADI', 24, 42);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 15px ${FONT}`;
  ctx.fillText('Taktik Sawah — pasukan tani vs hama', 250, 41);
  const players = aliveUnits(game, 'player').length;
  const enemies = aliveUnits(game, 'enemy').length;
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  const phaseText =
    game.phase === PHASE_WON ? 'MENANG!' :
    game.phase === PHASE_LOST ? 'KALAH' :
    game.phase === PHASE_ENEMY ? 'Giliran Hama…' : 'Giliranmu';
  ctx.fillText(`Ronde ${game.round}  •  ${phaseText}`, 1256, 30);
  ctx.font = `400 15px ${FONT}`;
  ctx.fillStyle = PALETTE.player;
  ctx.fillText(`Tani ${players}`, 1130, 56);
  ctx.fillStyle = PALETTE.enemy;
  ctx.fillText(`Hama ${enemies}`, 1256, 56);
}

function drawSidebar(ctx, game) {
  const x = SIDEBAR_X;
  const w = SIDEBAR_W;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, BOARD_Y, w, ROWS * TILE, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Turn order.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Giliran (Turn Order)', x + 16, BOARD_Y + 28);
  const order = turnOrder(game);
  const ROW_H = 28;
  let y = BOARD_Y + 40;
  for (const u of order) {
    const isPlayer = u.side === 'player';
    const activeSide = game.phase === PHASE_PLAYER ? 'player' : game.phase === PHASE_ENEMY ? 'enemy' : null;
    ctx.fillStyle = u.side === activeSide ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, x + 10, y, w - 20, ROW_H - 4, 6);
    ctx.fill();
    ctx.fillStyle = isPlayer ? PALETTE.player : PALETTE.enemy;
    ctx.beginPath();
    ctx.arc(x + 28, y + 12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(u.name, x + 42, y + 17);
    ctx.textAlign = 'right';
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText(`${u.hp}/${u.maxHp} HP  •  ${isPlayer ? 'Tani' : 'Hama'}`, x + w - 16, y + 17);
    ctx.textAlign = 'left';
    y += ROW_H;
  }

  // Selected unit card.
  const sel = selectedUnit(game);
  const cardY = BOARD_Y + 40 + order.length * ROW_H + 10;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 10, cardY, w - 20, 84, 8);
  ctx.fill();
  if (sel !== null) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(sel.name, x + 24, cardY + 24);
    ctx.font = `400 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(
      `Serang ${sel.atk}  •  Gerak ${sel.move} petak  •  Jangkauan ${sel.range}  •  HP ${sel.hp}/${sel.maxHp}`,
      x + 24,
      cardY + 46,
    );
    ctx.fillText(
      sel.moved ? (sel.acted ? 'Sudah bergerak & menyerang.' : 'Sudah bergerak — masih bisa menyerang.') :
      sel.acted ? 'Sudah menyerang — masih bisa bergerak.' : 'Bisa bergerak & menyerang.',
      x + 24,
      cardY + 68,
    );
    drawUnitIcon(ctx, sel.kind, x + w - 48, cardY + 42, 44, sel.side === 'player' ? PALETTE.player : PALETTE.enemy);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText('Klik salah satu pasukanmu untuk memilihnya.', x + 24, cardY + 30);
    ctx.fillText('Biru = bisa digerakkan • Merah = bisa diserang.', x + 24, cardY + 54);
  }

  // Log.
  const logY = cardY + 100;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Catatan Pertempuran', x + 16, logY);
  ctx.font = `400 12px ${FONT}`;
  ctx.fillStyle = PALETTE.log;
  const lines = game.log.slice(-4);
  lines.forEach((line, i) => ctx.fillText(line.slice(0, 64), x + 16, logY + 20 + i * 16));

  // Buttons.
  const endEnabled = game.phase === PHASE_PLAYER;
  ctx.fillStyle = endEnabled ? PALETTE.gold : '#5a6b52';
  roundRect(ctx, END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.w, END_TURN_RECT.h, 8);
  ctx.fill();
  ctx.fillStyle = '#1d2f1a';
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Akhiri Giliran  (E)', END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 24);
  ctx.fillStyle = PALETTE.panelEdge;
  roundRect(ctx, RESTART_RECT.x, RESTART_RECT.y, RESTART_RECT.w, RESTART_RECT.h, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText('Mulai Ulang  (R)', RESTART_RECT.x + RESTART_RECT.w / 2, RESTART_RECT.y + 22);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, title, subtitle, detail) {
  ctx.fillStyle = 'rgba(8, 16, 8, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 640;
  const h = 300;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText(title, FIELD.width / 2, y + 82);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 19px ${FONT}`;
  ctx.fillText(subtitle, FIELD.width / 2, y + 128);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText(detail, FIELD.width / 2, y + 164);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Tekan Spasi atau klik untuk main lagi', FIELD.width / 2, y + 218);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  drawOverlay(
    ctx,
    'PERANG PADI',
    'Taktik sawah: gerakkan pasukan tani, kalahkan hama!',
    'Klik pasukanmu (biru) lalu petak biru untuk bergerak, petak merah untuk menyerang.',
  );
}

function drawEnd(ctx, game, won) {
  const players = aliveUnits(game, 'player').length;
  const enemies = aliveUnits(game, 'enemy').length;
  drawOverlay(
    ctx,
    won ? 'PANEN RAYA!' : 'SAWAH GUGUR…',
    won
      ? `Semua hama tumbang di ronde ${game.round}. Panen terselamatkan!`
      : `Semua pasukan tani gugur di ronde ${game.round}.`,
    won
      ? `Hama dikalahkan: ${game.kills}  •  Pasukan selamat: ${players}`
      : `Hama tersisa: ${enemies}  •  Pasukan gugur: ${game.losses}`,
  );
}

/** Paint one frame: top bar, board, ranges, units, sidebar, and any overlay. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(game, screen) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawTopbar(ctx, game);
    drawBoard(ctx, game);
    if (screen !== SCREEN_TITLE) drawRanges(ctx, game);
    drawUnits(ctx, game);
    drawSidebar(ctx, game);
    if (screen === SCREEN_TITLE) drawTitle(ctx, game);
    else if (screen === SCREEN_WON) drawEnd(ctx, game, true);
    else if (screen === SCREEN_LOST) drawEnd(ctx, game, false);
  }

  return { draw, resize };
}

/** Logical (1280x720) coordinates of a pointer event on the canvas. */
export function logicalPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}

/** Which board tile (if any) a logical point falls on. */
export function tileAtPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return null;
  return { x, y };
}
