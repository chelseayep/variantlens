const Protein = require('../models/Protein');
const { fetchProtein } = require('./uniprot');

function toPublic(doc) {
  return {
    accession: doc.accession,
    id: doc.id,
    gene: doc.gene,
    taxonId: doc.taxonId,
    length: doc.length,
    sequence: doc.sequence,
    features: doc.features,
  };
}

async function getProtein(accession) {
  const cached = await Protein.findOne({ accession }).lean();
  // Entries cached before taxonId was stored are refetched once.
  if (cached && cached.taxonId !== undefined) return toPublic(cached);

  const fresh = await fetchProtein(accession);
  if (!fresh) return null;

  if (cached) {
    await Protein.replaceOne({ _id: cached._id }, fresh);
    return toPublic(fresh);
  }

  try {
    const saved = await Protein.create(fresh);
    return toPublic(saved.toObject());
  } catch (err) {
    // Two searches for a new accession can both miss the cache.
    if (err.code === 11000) {
      const existing = await Protein.findOne({ accession }).lean();
      return toPublic(existing);
    }
    throw err;
  }
}

module.exports = { getProtein };
