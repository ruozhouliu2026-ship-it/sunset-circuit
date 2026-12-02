// The race itself: cars, laps, timing and the rules. The world advances in
// fixed STEP slices; the renderer only paints what is here. A car is a
// position, a heading and a speed along that heading. The player steers
// with the keys; the rivals chase a point ahead on the centreline and brake
// for the bends they can see coming.

import { CAR, CAR_COUNT, COUNTDOWN, DRIVERS, LAPS, STEP, TRACK } from './config.js';
import {
  SAMPLE_COUNT,
  TRACK_LENGTH,
  bendAt,
  distanceAt,
  nearestSample,
  sampleAt,
  tangentAt,
} from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_OFFTRACK = 4;

const START_INDEX = 0;

/** Where a car starts on the grid: two rows of two, behind the line. */
function gridSlot(i) {
  const row = Math.floor(i / 2);
  const side = i % 2 === 0 ? -1 : 1;
  return { back: 30 + row * 34, lateral: side * 32 };
}

function makeCar(i, rng) {
  const slot = gridSlot(i);
  const start = sampleAt(START_INDEX);
  const angle = tangentAt(START_INDEX);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  return {
    index: i,
    name: DRIVERS[i].name,
    colour: DRIVERS[i].colour,
    dark: DRIVERS[i].dark,
    pace: DRIVERS[i].pace * (0.98 + rng.next() * 0.04),
    x: start.x - Math.cos(angle) * slot.back + nx * slot.lateral,
    y: start.y - Math.sin(angle) * slot.back + ny * slot.lateral,
    heading: angle,
    speed: 0,
    sample: START_INDEX,
    progress: -slot.back,
    lap: 1,
    lapStart: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    finished: false,
    finishMs: 0,
    offTrack: false,
    drift: 0,
  };
}

/** A fresh race. `rng` seeds the rivals' pace so a seed replays. */
export function createWorld(rng) {
  const cars = [];
  for (let i = 0; i < CAR_COUNT; i += 1) cars.push(makeCar(i, rng));
  return {
    cars,
    state: 'title',
    countdown: 0,
    beat: 0,
    timeMs: 0,
    over: false,
    results: [],
    events: 0,
  };
}

/** Put every car back on the grid and the race back to the title screen. */
export function resetWorld(world, rng) {
  const fresh = createWorld(rng);
  world.cars = fresh.cars;
  world.state = 'title';
  world.countdown = 0;
  world.beat = 0;
  world.timeMs = 0;
  world.over = false;
  world.results = [];
  world.events = 0;
}

/** Begin the countdown; the cars hold still until the lights go out. */
export function startCountdown(world) {
  world.state = 'countdown';
  world.countdown = COUNTDOWN.beats * COUNTDOWN.beatSeconds;
  world.beat = 0;
  world.timeMs = 0;
}

/** The player's standing: 1 while leading, CAR_COUNT while last. */
export function playerPosition(world) {
  const order = [...world.cars].sort((a, b) => b.progress - a.progress);
  return order.findIndex((car) => car.index === 0) + 1;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export { ordinal };

/** The standings, best progress first. */
export function standings(world) {
  return [...world.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    return b.progress - a.progress;
  });
}

function steerToward(car, targetAngle, dt) {
  let diff = targetAngle - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const grip = Math.min(1, Math.abs(car.speed) / CAR.steerMinSpeed);
  const turn = Math.max(-1, Math.min(1, diff * 2.2)) * CAR.steerRate * grip * dt;
  car.heading += Math.sign(car.speed) * turn;
}

function moveCar(car, dt) {
  car.x += Math.cos(car.heading) * car.speed * dt;
  car.y += Math.sin(car.heading) * car.speed * dt;
}

/** One fixed step for one car: steering, throttle, drag and the surface. */
function stepCar(car, input, dt) {
  const found = nearestSample(car.x, car.y, car.sample);
  car.sample = found.index;
  const onRoad = found.distance <= TRACK.halfWidth;
  const onVerge = !onRoad && found.distance <= TRACK.halfWidth + TRACK.verge;
  car.offTrack = !onRoad && !onVerge;
  const top = car.offTrack ? CAR.grassTopSpeed : CAR.topSpeed;
  const drag = CAR.drag + (car.offTrack ? CAR.grassDrag : 0);

  if (input.up) car.speed += CAR.accel * dt;
  if (input.down) {
    if (car.speed > 20) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.accel * 0.5 * dt;
  }
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * CAR.accel * 0.35 * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - CAR.brake * dt);
  if (car.speed < -CAR.reverseTop) car.speed = -CAR.reverseTop;
  car.speed -= car.speed * drag * dt;
  if (Math.abs(car.speed) < 4 && !input.up && !input.down) car.speed = 0;

  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  if (steer !== 0 && car.speed !== 0) {
    const grip = Math.min(1, Math.abs(car.speed) / CAR.steerMinSpeed);
    car.heading += Math.sign(car.speed) * steer * CAR.steerRate * grip * dt;
  }
  car.drift = Math.abs(steer) > 0 && Math.abs(car.speed) > CAR.topSpeed * 0.55 ? 1 : 0;
  moveCar(car, dt);
}

/** A rival's input for this step: chase a point ahead, brake for bends. */
function rivalInput(car) {
  const look = Math.max(8, Math.floor(car.speed / 14));
  const ahead = sampleAt(car.sample + look);
  // Each rival holds its own line across the asphalt so the field spreads
  // out instead of queueing nose to tail on the centreline.
  const angle = tangentAt(car.sample + look);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  const offset = (car.index - 1.5) * 16;
  const tx = ahead.x + nx * offset;
  const ty = ahead.y + ny * offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const bend = Math.abs(bendAt(car.sample + 30));
  const cornerSpeed = bend > 0.0009 ? CAR.topSpeed * 0.52 : bend > 0.0005 ? CAR.topSpeed * 0.72 : CAR.topSpeed;
  const target = Math.min(cornerSpeed, CAR.topSpeed * car.pace);
  return {
    up: car.speed < target,
    down: car.speed > target + 30,
    left: diff < -0.05,
    right: diff > 0.05,
  };
}

/** Push overlapping cars apart so the field cannot stack up. */
function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR.width + 6;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Advance the race one fixed step. Returns the events that happened. */
export function stepWorld(world, held, dt = STEP) {
  let events = 0;
  if (world.state === 'countdown') {
    world.countdown -= dt;
    const beat = Math.min(
      COUNTDOWN.beats,
      Math.floor((COUNTDOWN.beats * COUNTDOWN.beatSeconds - world.countdown) / COUNTDOWN.beatSeconds) + 1,
    );
    world.beat = Math.max(world.beat, beat);
    if (world.countdown <= 0) world.state = 'play';
    return 0;
  }
  if (world.state !== 'play') return 0;

  world.timeMs += dt * 1000;
  for (const car of world.cars) {
    const input = car.index === 0 ? held : rivalInput(car);
    stepCar(car, input, dt);
    // Progress along the loop: the distance travelled since the previous
    // step, wrapped into (-halfLap, halfLap] so crossing the start line
    // keeps counting forward instead of jumping backwards.
    const now = distanceAt(car.sample);
    const prev = car._prevDist ?? now;
    let step = now - prev;
    if (step > TRACK_LENGTH / 2) step -= TRACK_LENGTH;
    if (step < -TRACK_LENGTH / 2) step += TRACK_LENGTH;
    car._prevDist = now;
    car.progress += step;
    const lap = Math.floor(car.progress / TRACK_LENGTH) + 1;
    if (lap > car.lap && lap <= LAPS) {
      car.lastLapMs = world.timeMs - car.lapStart;
      if (car.bestLapMs === 0 || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
      car.lap = lap;
      car.lapStart = world.timeMs;
      if (car.index === 0) events |= EVENT_LAP;
    }
    if (!car.finished && car.progress >= LAPS * TRACK_LENGTH) {
      car.finished = true;
      car.finishMs = world.timeMs;
      world.results.push(car);
      if (car.index === 0) events |= EVENT_FINISH;
    }
  }
  separateCars(world.cars);
  if (world.cars.every((car) => car.finished)) {
    world.state = 'over';
    world.over = true;
  }
  world.events = events;
  return events;
}
