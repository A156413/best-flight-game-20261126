// The screenshot scenes behind ?shot=start|play|ridge|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (aim at the next ring, sidestep the nearest balloon),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { nextBalloon, nextRing } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const RIDGE_SECONDS = 55;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Steer toward the next ring and away from the nearest balloon. The play
 * scene's pilot looks ahead and threads rings; the end scene's pilot reacts
 * late, so it is caught out as a hurried player is.
 */
function autopilot(state, lookAhead) {
  const ring = nextRing(state);
  const balloon = nextBalloon(state);
  let targetLane = 0;
  let targetHeight = 0.45;
  if (ring) {
    targetLane = ring.x;
    targetHeight = ring.y;
  }
  if (balloon && balloon.z < 1400 * lookAhead) {
    // Sidestep: pass on the side with more room.
    const away = balloon.x > state.lane ? -1 : 1;
    targetLane = clamp(balloon.x + away * 0.45, -0.95, 0.95);
    if (Math.abs(balloon.y - targetHeight) < 0.2) {
      targetHeight = clamp(balloon.y + (balloon.y > 0.5 ? -0.3 : 0.3), 0.15, 0.85);
    }
  }
  return {
    roll: clamp((targetLane - state.lane) * 2.5, -1, 1),
    pitch: clamp((targetHeight - state.height) * 2.5, -1, 1),
    // Hold the throttle near cruising power: the control is a correction,
    // not a nudge, or it would wind all the way to full.
    throttle: clamp((0.65 - state.throttle) * 3, -1, 1),
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'ridge' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { roll: 0, pitch: 0, throttle: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'ridge' ? RIDGE_SECONDS : PLAY_SECONDS;
  const lookAhead = name === 'end' ? 0.55 : 1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, lookAhead), false);
    if (events & 4) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}

export { SAMPLE };
