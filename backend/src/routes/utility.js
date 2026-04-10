const express = require('express');
const utilityService = require('../services/utility');

const router = express.Router();

// GET /job-titles
router.get('/job-titles', (_req, res) => {
    const result = utilityService.getJobTitles();
    res.json(result);
});

// GET /industries
router.get('/industries', (_req, res) => {
    res.json({
        industries: [
            'Technology', 'Finance', 'Healthcare', 'Marketing', 'Engineering',
            'Sales', 'Legal', 'Education', 'Design', 'Operations', 'Consulting', 'Other'
        ]
    });
});

module.exports = router;