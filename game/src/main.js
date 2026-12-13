// Boot and the one loop: input is read every frame and the renderer paints what
// is there. The game moves between four screens: title, play, won and lost.
//
// ?seed=N fixes the battle. ?shot=start|mid|win|lose (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot; the scene summary lands in #test-state for play-test checks.
import { DEFAULT_SEED } from './config.js';
import { createGame, PHASE_WON, PHASE_LOST, endPlayerTurn, aliveUnits } from './state.js';
import { ACTION_CONFIRM, ACTION_END_TURN, ACTION_RESTART, ACTION_CANCEL, createInput, resolveClick } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WON, SCREEN_LOST } from './render.js';
import { stageShot } from './shots.js';

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message ?? event.error ?? 'unknown error'));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__errors.push(`unhandled rejection: ${String(event.reason ?? 'unknown')}`);
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const testState = document.getElementById('test-state');
const game = createGame(seed);
const renderer = createRenderer(canvas);

function summary(screen) {
  return JSON.stringify({
    shot: shot ?? null,
    seed,
    screen,
    phase: game.phase,
    round: game.round,
    players: aliveUnits(game, 'player').length,
    enemies: aliveUnits(game, 'enemy').length,
    kills: game.kills,
    losses: game.losses,
    errors: window.__errors,
  });
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      testState.textContent = summary(scene.screen);
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, game);
  let screen = SCREEN_TITLE;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createGame(seed);
    Object.assign(game, fresh);
    screen = SCREEN_PLAY;
    const first = aliveUnits(game, 'player')[0];
    if (first !== undefined) game.selectedId = first.id;
    announce('Bermain. Giliran pasukan tani — kalahkan semua hama.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_LOST;
    announce(won ? `Menang! Sawah selamat di ronde ${game.round}.` : `Kalah. Hama menguasai sawah di ronde ${game.round}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_RESTART) {
      startGame();
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_WON || screen === SCREEN_LOST) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_CANCEL) {
      game.selectedId = null;
      return;
    }
    if (actions & ACTION_END_TURN && game.phase === PHASE_PLAYER) {
      game.selectedId = null;
      endPlayerTurn(game);
      if (game.phase === PHASE_WON) endGame(true);
      else if (game.phase === PHASE_LOST) endGame(false);
      return;
    }
    if ((actions & ACTION_CONFIRM) && click !== null) {
      resolveClick(game, click);
      if (game.phase === PHASE_WON) endGame(true);
      else if (game.phase === PHASE_LOST) endGame(false);
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    if (game.phase === PHASE_WON && screen === SCREEN_PLAY) endGame(true);
    else if (game.phase === PHASE_LOST && screen === SCREEN_PLAY) endGame(false);
    renderer.draw(game, screen);
  }

  announce('Perang Padi. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
