// Deterministic seeded PRNG (mulberry32) for reproducible simulation & screenshots.
export function createRandom(initialSeed = 42) {
  let state = (initialSeed >>> 0) || 1;
  const next = () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const range = (min, max) => min + next() * (max - min);
  return { next, range, int: (a, b) => Math.floor(range(a, b + 1)), pick: (l) => l[Math.floor(next() * l.length)], reset: (s = initialSeed) => { state = (s >>> 0) || 1; } };
}
