const mongoose = require('mongoose');

const ALPHABET = 'ACDEFGHIKLMNPQRSTVWY';

const predictionMatrixSchema = new mongoose.Schema({
    accession: { type: String, required: true },
    sequenceHash: { type: String, required: true },
    model: { type: String, required: true, enum: ['blosum62', 'esm2', 'alphamissense'] },
    modelVersion: { type: String, required: true },
    length: { type: Number, required: true },
    alphabet: {
        type: String,
        required: true,
        enum: [ALPHABET],
        default: ALPHABET,
    },
    scores: { type: [[Number]], required: true },
    unscoredPositions: { type: [Number], required: true },
});

predictionMatrixSchema.index(
    { sequenceHash: 1, model: 1, modelVersion: 1 },
    { unique: true },
);

module.exports = mongoose.model('PredictionMatrix', predictionMatrixSchema);
