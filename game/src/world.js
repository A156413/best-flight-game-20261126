// Skyline Courier — Ring Run: the world. Pure simulation, no DOM and no
// drawing here, so the same code can be stepped in a test: the aircraft flies
// down a dawn valley, threading glowing rings and dodging hot-air balloons,
// for 120 seconds on three lives. The renderer only paints this state.
import {
  ALT_GROUND_CRASH,
  ALT_MAX,
  ALT_MIN,
  ALT_START,
  BALLOON_HIT_DX,
  BALLOON_HIT_DY,
  BALLOON_SPAWN_Z,
  COMBO_MAX,
  DISTANCE_POINTS_PER_METRE,
  FUEL_DRAIN_PER_SECOND,
  FUEL_MAX,
  FUEL_PER_RING,
  LANE_MAX,
  LANE_MIN,
  LIVES,
  RING_PASS_DX,
  RING_PASS_DY,
  RING_POINTS,
  RING_SPACING,
  RING_SPAWN_Z,
  RUN_SECONDS,
  RUNWAY_LENGTH,
  SPEED_MAX,
  SPEED_MIN,
  SPEED_START,
  STEP,
} from './config.js';
import { pick, range } from './random.js';

export const EVENT_RING = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_FUEL = 8;

export const KIND_RING = 'ring';
export const KIND_BALLOON = 'balloon';

const BALLOON_COLOURS = [
  ['#e74c3c', '#f9d976'],
  ['#3498db', '#ffffff'],
  ['#9b59b6', '#f1c40f'],
  ['#e67e22', '#2ecc71'],
  ['#1abc9c', '#f39c12'],
];

/** Metres per second for a speed in knots. */
function knotsToMs(knots) {
  return knots * 0.514444;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** A fresh ring ahead, somewhere across the valley and up in the sky. */
function makeRing(random, z) {
  return {
    kind: KIND_RING,
    z,
    x: range(random, -0.85, 0.85),
    y: range(random, 0.2, 0.7),
    hue: pick(random, ['#ff9f1c', '#2ec4b6', '#e71d73', '#4361ee']),
    active: true,
    passed: false,
  };
}

/** A hot-air balloon drifting in the flight band. */
function makeBalloon(random, z) {
  const colours = pick(random, BALLOON_COLOURS);
  return {
    kind: KIND_BALLOON,
    z,
    x: range(random, -0.9, 0.9),
    y: range(random, 0.2, 0.75),
    primary: colours[0],
    secondary: colours[1],
    drift: range(random, -0.02, 0.02),
    active: true,
  };
}

export function createWorld(random) {
  const state = {
    time: 0,
    timeLeft: RUN_SECONDS,
    distance: 0,
    speed: SPEED_START,
    throttle: 0.55,
    altitude: ALT_START,
    lane: 0,
    height: 0.45,
    pitch: 0,
    roll: 0,
    heading: 27,
    fuel: FUEL_MAX,
    score: 0,
    rings: 0,
    combo: 0,
    bestCombo: 0,
    lives: LIVES,
    invulnerable: 0,
    message: '',
    messageTime: 0,
    ringsAhead: [],
    balloons: [],
    nextRingAt: 500,
    nextBalloonAt: 1600,
    over: false,
    overReason: '',
    tookOff: false,
    landed: false,
  };

  function spawnAhead() {
    // A ring is born the moment its marker comes within RING_SPAWN_Z ahead,
    // at its true remaining distance, so the first rings are already
    // staggered down the valley instead of arriving in a clump.
    while (state.nextRingAt < state.distance + RING_SPAWN_Z) {
      state.ringsAhead.push(makeRing(random, state.nextRingAt - state.distance));
      state.nextRingAt += RING_SPACING;
    }
    while (state.nextBalloonAt < state.distance + BALLOON_SPAWN_Z) {
      state.balloons.push(makeBalloon(random, state.nextBalloonAt - state.distance));
      state.nextBalloonAt += range(random, 1400, 2400);
    }
  }

  function say(text, seconds = 2) {
    state.message = text;
    state.messageTime = seconds;
  }

  function crash(reason) {
    if (state.invulnerable > 0 || state.over) return EVENT_HIT;
    state.lives -= 1;
    state.combo = 0;
    state.invulnerable = 2.5;
    if (state.lives <= 0) {
      state.over = true;
      state.overReason = reason;
      return EVENT_HIT | EVENT_OVER;
    }
    state.altitude = 2000;
    state.height = 0.45;
    state.speed = Math.max(state.speed, 140);
    state.pitch = 0;
    state.roll = 0;
    say(reason, 2.5);
    return EVENT_HIT;
  }

  function reset() {
    state.time = 0;
    state.timeLeft = RUN_SECONDS;
    state.distance = 0;
    state.speed = SPEED_START;
    state.throttle = 0.55;
    state.altitude = ALT_START;
    state.lane = 0;
    state.height = 0.45;
    state.pitch = 0;
    state.roll = 0;
    state.heading = 27;
    state.fuel = FUEL_MAX;
    state.score = 0;
    state.rings = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.lives = LIVES;
    state.invulnerable = 0;
    state.message = '';
    state.messageTime = 0;
    state.ringsAhead = [];
    state.balloons = [];
    state.nextRingAt = 900;
    state.nextBalloonAt = 2200;
    state.over = false;
    state.overReason = '';
    state.tookOff = false;
    state.landed = false;
    spawnAhead();
  }

  /**
   * Advance the world one fixed step. `control` is { roll, pitch, throttle }
   * each in -1..1; `attract` runs the title-screen demo flight (gentle, safe,
   * never scores, never crashes). Returns an event bitmask.
   */
  function step(dt, control, attract) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    state.time += dt;
    state.timeLeft = Math.max(0, RUN_SECONDS - state.time);
    if (state.messageTime > 0) state.messageTime -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    if (attract) {
      // The title screen flies itself: a lazy circuit over the valley.
      state.throttle = 0.5;
      state.roll = Math.sin(state.time * 0.25) * 0.25;
      state.pitch = Math.sin(state.time * 0.4) * 0.08;
      state.speed += (150 - state.speed) * dt * 0.5;
      state.altitude = 1600 + Math.sin(state.time * 0.3) * 500;
      state.heading = 27 + Math.sin(state.time * 0.25) * 6;
    } else {
      state.throttle = clamp(state.throttle + control.throttle * dt * 0.6, 0, 1);
      const targetSpeed = SPEED_MIN + state.throttle * (SPEED_MAX - SPEED_MIN);
      state.speed += (targetSpeed - state.speed) * dt * 0.8;
      state.roll = clamp(state.roll + control.roll * dt * 2.2, -1, 1);
      state.roll *= Math.pow(0.35, dt);
      state.pitch = clamp(state.pitch + control.pitch * dt * 1.8, -1, 1);
      state.pitch *= Math.pow(0.5, dt);
      state.heading = (state.heading + state.roll * 14 * dt + 360) % 360;
      state.altitude = clamp(
        state.altitude + state.pitch * knotsToMs(state.speed) * dt * 1.3,
        ALT_MIN,
        ALT_MAX,
      );
      state.lane = clamp(state.lane + state.roll * dt * 0.85, LANE_MIN, LANE_MAX);
      state.fuel = Math.max(0, state.fuel - FUEL_DRAIN_PER_SECOND * state.throttle * dt);
    }
    state.height = (state.altitude - ALT_MIN) / (ALT_MAX - ALT_MIN);
    const advance = knotsToMs(state.speed) * dt;
    state.distance += advance;

    // The runway is behind the aircraft once it has flown past its length.
    if (!state.tookOff && state.distance > RUNWAY_LENGTH) {
      state.tookOff = true;
      say('Airborne — thread the rings!', 2.5);
    }

    spawnAhead();
    const passed = [];
    for (const ring of state.ringsAhead) {
      ring.z -= advance;
      if (ring.z <= 0 && !ring.passed) {
        ring.passed = true;
        const dx = Math.abs(ring.x - state.lane);
        const dy = Math.abs(ring.y - state.height);
        if (dx < RING_PASS_DX && dy < RING_PASS_DY) {
          state.combo = Math.min(state.combo + 1, COMBO_MAX);
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          state.rings += 1;
          state.score += RING_POINTS * state.combo;
          state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_PER_RING);
          say(state.combo > 1 ? `Ring! Combo x${state.combo}  +${RING_POINTS * state.combo}` : `Ring!  +${RING_POINTS * state.combo}`, 1.6);
          events |= EVENT_RING;
        } else {
          state.combo = 0;
        }
      }
      if (ring.z > -120) passed.push(ring);
    }
    state.ringsAhead = passed;

    const kept = [];
    for (const balloon of state.balloons) {
      balloon.z -= advance;
      balloon.x = clamp(balloon.x + balloon.drift * dt, LANE_MIN, LANE_MAX);
      if (balloon.z <= 0 && balloon.z > -120 && state.invulnerable <= 0 && !attract) {
        const dx = Math.abs(balloon.x - state.lane);
        const dy = Math.abs(balloon.y - state.height);
        if (dx < BALLOON_HIT_DX && dy < BALLOON_HIT_DY) {
          balloon.active = false;
          events |= crash('Balloon strike!');
        }
      }
      if (balloon.z > -120) kept.push(balloon);
    }
    state.balloons = kept;

    // The valley floor: low over the runway it is a take-off, anywhere else a crash.
    const overRunway = state.distance < RUNWAY_LENGTH + 200;
    if (!attract && state.altitude <= ALT_GROUND_CRASH && !overRunway) {
      events |= crash('Terrain!');
    }

    state.score += advance * DISTANCE_POINTS_PER_METRE;

    if (state.fuel <= 0 && !state.over) {
      state.over = true;
      state.overReason = 'Out of fuel — the courier glides home empty-handed.';
      events |= EVENT_OVER | EVENT_FUEL;
    }
    if (state.timeLeft <= 0 && !state.over) {
      state.over = true;
      state.overReason = 'Time! The mail is delivered and the run is scored.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, step, reset };
}

/** The nearest ring still ahead, or null. */
export function nextRing(state) {
  let best = null;
  for (const ring of state.ringsAhead) {
    if (ring.z > 0 && (best === null || ring.z < best.z)) best = ring;
  }
  return best;
}

/** The nearest balloon still ahead, or null. */
export function nextBalloon(state) {
  let best = null;
  for (const balloon of state.balloons) {
    if (balloon.z > 0 && (best === null || balloon.z < best.z)) best = balloon;
  }
  return best;
}

export { STEP };
