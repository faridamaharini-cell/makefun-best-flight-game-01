// random.js — tiny seeded random numbers for Meridian Sky Courier.
// Every procedural detail in the world (tree spots, cloud drift, island
// jitter) comes from one of these streams, so a fixed seed rebuilds the
// exact same archipelago on every load. No Math.random anywhere in the game.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Value-noise in 2D: smooth, repeatable bumps from a seeded grid.
export function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(64 * 64);
  for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1;
  const at = (ix, iz) => grid[((iz & 63) << 6) | (ix & 63)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, z) {
    const fx = Math.floor(x);
    const fz = Math.floor(z);
    const tx = smooth(x - fx);
    const tz = smooth(z - fz);
    const a = at(fx, fz);
    const b = at(fx + 1, fz);
    const c = at(fx, fz + 1);
    const d = at(fx + 1, fz + 1);
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  };
}

// Pick a number in [min, max) from a stream.
export function range(rand, min, max) {
  return min + rand() * (max - min);
}
