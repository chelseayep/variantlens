const express = require('express');
const router = express.Router();
const { getProtein } = require('../services/proteins');
const { getPredictionMatrix } = require('../services/predictions');

router.get('/:accession', async (req, res) => {
    const protein = await getProtein(req.params.accession);
    if (!protein) return res.status(404).json({ error: 'Protein not found' });
    res.status(200).json(protein);
});

router.get('/:accession/predictions', async (req, res) => {
    const predictions = await getPredictionMatrix(req.params.accession);
    if (!predictions) return res.status(404).json({ error: 'Predictions not found' });
    res.status(200).json(predictions);
});