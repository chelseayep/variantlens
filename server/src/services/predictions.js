const crypto = require('crypto');
const PredictionMatrix = require('../models/PredictionMatrix');
const { getProtein } = require('./proteins');
const { fetchAlphaMissense } = require('./alphamissense');

const inferenceUrl = process.env.INFERENCE_URL;

function versionFor(model) {
  if (model === 'blosum62') return 'BLOSUM62';
  if (model === 'esm2') return process.env.ESM_MODEL;
  throw new Error(`unknown model: ${model}`);
}

function toPublic(doc, cached) {
  return {
    accession: doc.accession,
    length: doc.length,
    model: doc.model,
    alphabet: doc.alphabet,
    scores: doc.scores,
    cached,
    unscoredPositions: doc.unscoredPositions,
  };
}

async function scoreSequence(model, sequence) {
  const response = await fetch(`${inferenceUrl}/score`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sequence, model }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    throw new Error(`inference responded ${response.status}`);
  }
  return response.json();
}

async function getPredictionMatrix(accession, model = 'blosum62') {
  const protein = await getProtein(accession);
  if (!protein) return null;

  const sequenceHash = crypto.createHash('sha256').update(protein.sequence).digest('hex');
  const modelVersion = versionFor(model);
  const key = { sequenceHash, model, modelVersion };

  const cached = await PredictionMatrix.findOne(key).lean();
  if (cached) return toPublic(cached, true);

  try {
    const computed = await computeMatrix(model, protein);
    if (!computed) return null;
    const saved = await PredictionMatrix.create({
      accession,
      sequenceHash,
      model,
      modelVersion,
      length: protein.length,
      alphabet: computed.alphabet,
      scores: computed.scores,
      unscoredPositions: computed.unscoredPositions,
    }); 
    return toPublic(saved.toObject(), false);
  } catch (err) {
    // Two searches for the same sequence can both miss the cache.
    if (err.code === 11000) {
      const existing = await PredictionMatrix.findOne(key).lean();
      return toPublic(existing, true);
    }
    throw err;
  }
}


function versionFor(model) {
  if (model === 'blosum62') return 'BLOSUM62';
  if (model === 'esm2') return process.env.ESM_MODEL;
  // One fixed release; change this to invalidate cached matrices.
  if (model === 'alphamissense') return 'AlphaMissense-2023';
  throw new Error(`unknown model: ${model}`);
}

// { alphabet, scores, unscoredPositions (1-based) }, or null when the source has none.
async function computeMatrix(model, protein) {
  if (model === 'alphamissense') return fetchAlphaMissense(protein.accession, protein.sequence);
  const scored = await scoreSequence(model, protein.sequence);
  return { ...scored, unscoredPositions: scored.unscoredPositions.map((pos) => pos + 1) };
}


module.exports = { getPredictionMatrix };
