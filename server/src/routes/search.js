const express = require('express');
const router = express.Router();
const { search } = require('../services/search');

const MAX_QUERY_LENGTH = 100;

function sendError(res, status, type, title) {
    res.status(status).json({ type, title, status });
}

router.get('/', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return sendError(res, 400, 'search', 'Enter a gene, protein name or accession');
    if (q.length > MAX_QUERY_LENGTH) return sendError(res, 400, 'search', 'Search text is too long');
    try {
        res.status(200).json({ query: q, results: await search(q) });
    } catch (err) {
        console.error(err);
        sendError(res, 502, 'search', 'Protein search failed');
    }
});

module.exports = router;
