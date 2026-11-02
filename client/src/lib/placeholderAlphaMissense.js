// PLACEHOLDER: stands in for real AlphaMissense scores until the server's
// /predictions?model=alphamissense endpoint exists (roadmap feature 4).
//
// Derived from the ESM-2 matrix plus deterministic noise, so it correlates with
// ESM-2 the way the real data roughly does and stays identical across renders.
// Never show it without the "placeholder" label.

// mulberry32: tiny seeded PRNG, so a given cell always gets the same noise.
function seeded(seed) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Approximately standard normal, via Box–Muller.
function gaussian(row, col) {
  const u1 = Math.max(seeded(row * 100003 + col * 7 + 1), 1e-9);
  const u2 = seeded(row * 100003 + col * 7 + 2);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const cache = new WeakMap();

export default function placeholderAlphaMissense(esm2, sequence) {
  if (cache.has(esm2)) return cache.get(esm2);

  const { alphabet } = esm2;
  const scores = esm2.scores.map((row, r) =>
    row.map((llr, col) => {
      if (sequence[col] === alphabet[r]) return null;
      const pathogenicity = 1 / (1 + Math.exp((llr + 6 + 2 * gaussian(r, col)) / 1.6));
      return Math.round(pathogenicity * 1000) / 1000;
    }),
  );

  const matrix = {
    accession: esm2.accession,
    length: esm2.length,
    model: 'alphamissense',
    alphabet,
    scores,
    cached: false,
    unscoredPositions: [],
    placeholder: true,
  };
  cache.set(esm2, matrix);
  return matrix;
}
