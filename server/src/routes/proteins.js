const express = require('express');
const router = express.Router();
const { getProtein } = require('../services/proteins');
const { getPredictionMatrix } = require('../services/predictions');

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

module.exports = router;