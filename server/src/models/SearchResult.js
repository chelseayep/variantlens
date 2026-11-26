const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
    accession: { type: String, required: true },
    gene: { type: String, default: null },
    name: { type: String, default: null },
    organism: { type: String, default: null },
    taxonId: { type: Number, default: null },
    length: { type: Number, default: null },
}, { _id: false });

const searchResultSchema = new mongoose.Schema({
    // Lower-cased and trimmed, so "brca1" and "BRCA1 " share an entry.
    query: { type: String, required: true, unique: true },
    results: { type: [matchSchema], required: true },
    // UniProt releases every eight weeks; a week keeps new entries reasonably fresh.
    fetchedAt: { type: Date, default: Date.now, expires: '7d' },
});

module.exports = mongoose.model('SearchResult', searchResultSchema);
