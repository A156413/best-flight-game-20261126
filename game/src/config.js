// Skyline Courier — Ring Run: tuning constants for the flight game.
// One place for every number the world, the renderer and the screenshots share.
export const STEP = 1 / 60;
export const BEST_KEY = 'skyline-courier-best';

// The run: 120 seconds on the clock, three lives, fuel for the whole trip
// when the pilot threads rings (each ring tops the tank up a little).
export const RUN_SECONDS = 120;
export const LIVES = 3;
export const FUEL_MAX = 100;
export const FUEL_DRAIN_PER_SECOND = 0.55;
export const FUEL_PER_RING = 7;

// Speed in knots; the throttle slides between the two ends.
export const SPEED_MIN = 90;
export const SPEED_MAX = 245;
export const SPEED_START = 140;

// Altitude in feet; the valley floor is 0 and the service ceiling 6,000.
export const ALT_MIN = 0;
export const ALT_MAX = 6000;
export const ALT_START = 2000;
export const ALT_GROUND_CRASH = 90;

// Lateral position across the valley, -1 (far left) to 1 (far right).
export const LANE_MIN = -1;
export const LANE_MAX = 1;

// Rings: how far ahead they appear, how far apart they sit, and how close
// the aircraft must be to their centre when they pass to count as threaded.
export const RING_SPAWN_Z = 3200;
export const RING_SPACING = 950;
export const RING_PASS_DX = 0.2;
export const RING_PASS_DY = 0.2;

// Balloons drift in the same band as the rings; a hit costs a life.
export const BALLOON_SPAWN_Z = 3200;
export const BALLOON_HIT_DX = 0.16;
export const BALLOON_HIT_DY = 0.16;

// Scoring: a ring is worth 100 times the current combo (combo tops out at 5),
// and every 50 metres flown is worth a point.
export const RING_POINTS = 100;
export const COMBO_MAX = 5;
export const DISTANCE_POINTS_PER_METRE = 1 / 50;

// The runway the flight starts from: 1,200 metres of strip at the valley's
// near end. While the aircraft is over it, low altitude is a take-off, not a crash.
export const RUNWAY_LENGTH = 1200;

// Where the horizon sits on the canvas, as a fraction of its height.
export const HORIZON_Y = 0.44;

// Canvas the screenshots are taken at (long side 1280, short side 800).
export const SHOT_WIDTH = 1280;
export const SHOT_HEIGHT = 800;
