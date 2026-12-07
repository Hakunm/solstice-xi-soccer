// Deterministic seeded PRNG (mulberry32) for reproducible AI decisions, crowd layout, and screenshots.

export function createRandom(initialSeed = 42) {
  let state = (initialSeed >>> 0) || 1;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function int(min, maxInclusive) {
    return Math.floor(range(min, maxInclusive + 1));
  }

  function pick(items) {
    return items[Math.floor(next() * items.length)];
  }

  function reset(newSeed = initialSeed) {
    state = (newSeed >>> 0) || 1;
  }

  return { next, range, int, pick, reset };
}
