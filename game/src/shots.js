// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh grid for a fixed time, steered by a simple
// autopilot (chase a point ahead on the centreline, brake for the bends it
// can see coming), so every frame is what a real race looks like and the
// same seed always gives the same frame.

import { CAR, STEP } from './config.js';
import { bendAt, sampleAt, tangentAt } from './track.js';
import { resetWorld, startCountdown, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** The autopilot's input for one car: chase the racing line, brake early. */
function autopilot(car) {
  const look = Math.max(10, Math.floor(car.speed / 12));
  const ahead = sampleAt(car.sample + look);
  // The player holds the inside line, a little off the centreline.
  const angle = tangentAt(car.sample + look);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  const tx = ahead.x + nx * -18;
  const ty = ahead.y + ny * -18;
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

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world, rng) {
  resetWorld(world, rng);
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  startCountdown(world);
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(limit / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, autopilot(world.cars[0]), SAMPLE);
    // The results screen only exists once every car has finished, so the
    // end scene waits for the whole field, not just the player.
    if (world.state === 'over') break;
  }
  if (world.state === 'over') return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}
