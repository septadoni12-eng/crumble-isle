// The seeded random source: mulberry32, one small integer of state. Every island is built from
// this, so ?seed=N always lays down the same island and the staged screenshots repeat.

/** Make a random() in [0, 1) from a 32-bit seed; the same seed replays the same numbers. */
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [0, n) from a random(). */
export function pick(random, n) {
  return Math.min(n - 1, Math.floor(random() * n));
}

/** A number in [lo, hi) from a random(). */
export function between(random, lo, hi) {
  return lo + random() * (hi - lo);
}
