const mongoose = require('mongoose');

const clinvarRecordSchema = new mongoose.Schema({
    accession: { type: String, required: true },
    classification: { type: String, default: null },
    reviewStatus: { type: String, default: null },
}, { _id: false });

const variantSchema = new mongoose.Schema({
    position: { type: Number, required: true },
    ref: { type: String, required: true },
    alt: { type: String, required: true },
    hgvsp: { type: String },
    classification: { type: String, default: null },
    reviewStatus: { type: String, default: null },
    clinvarRecords: { type: [clinvarRecordSchema], default: [] },
    alleleCount: { type: Number, default: null },
    alleleNumber: { type: Number, default: null },
    alleleFrequency: { type: Number, default: null },
    source: { type: String, required: true, enum: ['clinvar', 'gnomad', 'both'] },
}, { _id: false });

const variantSetSchema = new mongoose.Schema({
    accession: { type: String, required: true, unique: true },
    gene: { type: String, required: true },
    maneTranscript: {
        ensemblId: { type: String, required: true },
        refseqId: { type: String, required: true },
    },
    variants: { type: [variantSchema], required: true },
    clinvarTotal: { type: Number, required: true },
    clinvarTruncated: { type: Boolean, required: true },
    // ClinVar publishes weekly, so a week-old snapshot is never more than one release behind.
    fetchedAt: { type: Date, default: Date.now, expires: '7d' },
});

module.exports = mongoose.model('VariantSet', variantSetSchema);
