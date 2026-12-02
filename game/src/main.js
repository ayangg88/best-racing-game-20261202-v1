// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. Screens: title, play, paused, results.
//
// ?seed=N fixes the track decorations and AI jitter. ?shot=start|play|race|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { SEED_DEFAULT, STEP } from './config.js';
import { mulberry32, wrapAngle } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_GO, EVENT_LAP, PHASE_COUNTDOWN, PHASE_RACING, PHASE_RESULTS, PHASE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const BEST_KEY = 'ember-circuit.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED_DEFAULT;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(mulberry32(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    const v = Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '');
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  // Paint many frames: the camera eases toward its target, so the shot is settled.
  function paint() {
    renderer.draw(world.state, scene.screen, readBest());
    painted += 1;
    if (painted < 45) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world.startRace();
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Race started. Three, two, one, go!');
  }

  // Keyboard/mouse driving for the player car; holding the mouse steers toward it.
  function playerInput() {
    const held = { ...input.held };
    if (input.pointer.down && screen === SCREEN_PLAY && world.state.phase === PHASE_RACING) {
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.width / rect.width;
      const px = input.pointer.x * scale;
      const py = input.pointer.y * scale;
      const player = world.state.player;
      const wx = renderer.cam.x + (px - canvas.width / 2) / renderer.cam.zoom;
      const wy = renderer.cam.y + (py - canvas.height / 2) / renderer.cam.zoom;
      const want = Math.atan2(wy - player.y, wx - player.x);
      const diff = wrapAngle(want - player.angle);
      held.left = diff < -0.08;
      held.right = diff > 0.08;
      held.up = Math.abs(diff) < 1.9;
    }
    return held;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER)) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRace();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Racing.');
      }
    }
  }

  function step() {
    const events = world.step(STEP, playerInput());
    if (events & EVENT_GO) announce('Go!');
    if (events & EVENT_LAP) announce(`Lap ${world.state.player.lapsCompleted + 1} of 3.`);
    if (events & EVENT_FINISH) {
      const p = world.state.player;
      if (p.finishTime !== null && (best === 0 || p.finishTime < best)) {
        best = p.finishTime;
        saveBest(best);
      }
      announce(`Finished P${p.position} in ${p.finishTime.toFixed(3)} seconds.`);
    }
    if (world.state.phase === PHASE_RESULTS && screen !== SCREEN_OVER) screen = SCREEN_OVER;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) { accumulator -= STEP; continue; }
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Circuit. Press Enter or click to start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
