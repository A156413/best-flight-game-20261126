// A tiny seeded random generator (mulberry32) so a run with a fixed seed is
// the same run every time: the screenshots are reproducible, and so is play.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from the generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one of the values, at random. */
export function pick(random, values) {
  return values[Math.floor(random() * values.length)];
}
