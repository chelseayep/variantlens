const mongoose = require('mongoose');

const featureSchema = new mongoose.Schema({
    type: { type: String, required: true },
    start: { type: Number, required: true },
    end: { type: Number, required: true },
    description: { type: String, required: true },
}, { _id: false });

const proteinSchema = new mongoose.Schema({
    accession: { type: String, required: true, unique: true },
    id: { type: String, required: true },
    gene: { type: String, required: true },
    length: { type: Number, required: true },
    sequence: { type: String, required: true },
    features: { type: [featureSchema], required: true },
}, { id: false });

module.exports = mongoose.model('Protein', proteinSchema);
