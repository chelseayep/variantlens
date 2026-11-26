const SearchResult = require('../models/SearchResult');
const { searchProteins } = require('./uniprot');

const normalise = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();

async function search(text) {
  const query = normalise(text);
  const cached = await SearchResult.findOne({ query }).lean();
  if (cached) return cached.results;

  const results = await searchProteins(query);
  // Two identical searches can both miss the cache; the second write is redundant.
  await SearchResult.updateOne({ query }, { query, results, fetchedAt: new Date() }, { upsert: true });
  return results;
}

module.exports = { search };
