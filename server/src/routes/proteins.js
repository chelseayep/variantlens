const express = require('express');
const router = express.Router();
const { getProtein } = require('../services/proteins');
const { getPredictionMatrix } = require('../services/predictions');
const { getStructure } = require('../services/alphafold');
const { getVariants } = require('../services/variants');

function sendError(res, status, type, title) {
    res.status(status).json({ type, title, status });
}

router.get('/:accession', async (req, res) => {
    try {
        const protein = await getProtein(req.params.accession);
        if (!protein) return sendError(res, 404, 'protein', 'Protein not found');
        res.status(200).json(protein);
    } catch (err) {
        console.error(err);
        sendError(res, 502, 'protein', 'Protein lookup failed');
    }
});

router.get('/:accession/predictions', async (req, res) => {
    try {
        const predictions = await getPredictionMatrix(req.params.accession, req.query.model);
        if (!predictions) return sendError(res, 404, 'predictions', 'Predictions not found');
        res.status(200).json(predictions);
    } catch (err) {
        console.error(err);
        sendError(res, 502, 'predictions', 'Prediction lookup failed');
    }
});


router.get('/:accession/structure', async (req, res) => {
    try {
        const structure = await getStructure(req.params.accession);
        if (!structure) return sendError(res, 404, 'structure', 'Structure not found');
        res.status(200).json(structure);
    } catch (err) {
        console.error(err);
        sendError(res, 502, 'structure', 'Structure lookup failed');
    }
});

router.get('/:accession/variants', async (req, res) => {
    try {
        const protein = await getProtein(req.params.accession);
        if (!protein) return sendError(res, 404, 'variants', 'Protein not found');
        const variants = await getVariants({
            accession: protein.accession,
            gene: protein.gene,
            sequence: protein.sequence,
            taxonId: protein.taxonId,
        });
        res.status(200).json(variants);
    } catch (err) {
        console.error(err);
        sendError(res, 502, 'variants', 'Variant lookup failed');
    }
});

module.exports = router;