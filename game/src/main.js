// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The race moves between five screens:
// title, countdown, play, paused and results.
//
// ?seed=N fixes the rivals' pace and the racing line. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, LAPS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_FINISH,
  EVENT_LAP,
  createWorld,
  resetWorld,
  startCountdown,
  stepWorld,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import {
  SCREEN_COUNTDOWN,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const world = createWorld(rng);
const renderer = createRenderer(canvas);
const sound = createSound();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(ms) {
  const best = readBest();
  if (best === 0 || ms < best) {
    try {
      window.localStorage.setItem(BEST_KEY, String(ms));
    } catch {
      // Private mode or no storage: the race still counts.
    }
    return ms;
  }
  return best;
}

let bestMs = readBest();
let screen = SCREEN_TITLE;
let paused = false;
let lastBeat = 0;

/** Exposed for the play-test: the live world and screen. */
window.__game = { world, get screen() { return screen; } };

function announce() {
  const player = world.cars[0];
  status.textContent =
    `Sunset Circuit, lap ${Math.min(player.lap, LAPS)} of ${LAPS}, ` +
    `${Math.round(Math.abs(player.speed) * 0.6)} kilometres per hour.`;
}

function handleActions() {
  if (input.consume(ACTION_MUTE)) sound.toggleMute();
  if (input.consume(ACTION_RESTART) && screen !== SCREEN_TITLE) {
    resetWorld(world, createRandom(seed));
    screen = SCREEN_TITLE;
    paused = false;
    lastBeat = 0;
    return;
  }
  if (input.consume(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
    paused = !paused;
    screen = paused ? SCREEN_PAUSED : SCREEN_PLAY;
    return;
  }
  if (screen === SCREEN_TITLE && input.consume(ACTION_CONFIRM)) {
    startCountdown(world);
    screen = SCREEN_COUNTDOWN;
    lastBeat = 0;
  } else if (screen === SCREEN_OVER && input.consume(ACTION_CONFIRM)) {
    resetWorld(world, createRandom(seed));
    screen = SCREEN_TITLE;
  }
}

if (shot) {
  const staged = stageShot(shot, world, rng);
  screen = staged.screen;
  if (screen === SCREEN_OVER) bestMs = saveBest(world.cars[0].finishMs);
  renderer.draw(world, screen, bestMs);
  renderer.draw(world, screen, bestMs);
  announce();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      if (world.beat !== lastBeat) {
        lastBeat = world.beat;
        if (world.state === 'countdown') sound.countdown(world.beat);
      }
      if (!paused) {
        acc += dt;
        while (acc >= STEP) {
          acc -= STEP;
          const events = stepWorld(world, input.held, STEP);
          if (events & EVENT_LAP) sound.lap();
          if (events & EVENT_FINISH) {
            sound.finish();
            bestMs = saveBest(world.cars[0].finishMs);
          }
        }
      }
      if (world.state === 'play' && screen === SCREEN_COUNTDOWN) {
        sound.go();
        screen = SCREEN_PLAY;
      } else if (world.state === 'over' && screen !== SCREEN_OVER) {
        screen = SCREEN_OVER;
      }
    }
    renderer.draw(world, screen, bestMs);
    announce();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
