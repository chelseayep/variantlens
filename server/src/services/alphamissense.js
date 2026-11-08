// AlphaMissense substitution scores, precomputed by DeepMind and served as a
// CSV by AlphaFold DB. Parsed into the same 20×L shape as a scorer's matrix.
const { fetchEntry, USER_AGENT } = require('./alphafold');

const ALPHABET = 'ACDEFGHIKLMNPQRSTVWY';

function parseAlphaMissense(csv, sequence) {
  const scores = Array.from(ALPHABET, () => new Array(sequence.length).fill(null));
  let mismatched = 0;

  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [variant, value] = line.split(',');
    const match = /^([A-Z])(\d+)([A-Z])$/.exec(variant);
    if (!match) continue;
    const [, ref, pos, alt] = match;
    const position = Number(pos);
    const row = ALPHABET.indexOf(alt);
    if (row < 0 || position < 1 || position > sequence.length) continue;
    if (sequence[position - 1] !== ref) {
      mismatched += 1;
      continue;
    }
    scores[row][position - 1] = Number(value);
  }

  const unscoredPositions = [];
  for (let col = 0; col < sequence.length; col += 1) {
    if (scores.every((row) => row[col] === null)) unscoredPositions.push(col + 1);
  }
  return { scores, unscoredPositions, mismatched };
}

/** The matrix for one protein, or null when AlphaMissense has nothing usable for it. */
async function fetchAlphaMissense(accession, sequence) {
  const entry = await fetchEntry(accession);
  if (!entry?.amAnnotationsUrl) return null;
  // Scores on another sequence version would land on the wrong residues.
  if (entry.uniprotSequence !== sequence) return null;

  const response = await fetch(entry.amAnnotationsUrl, { headers: { 'user-agent': USER_AGENT } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`AlphaMissense CSV responded ${response.status}`);

  const { scores, unscoredPositions } = parseAlphaMissense(await response.text(), sequence);
  return { alphabet: ALPHABET, scores, unscoredPositions };
}

module.exports = { parseAlphaMissense, fetchAlphaMissense };