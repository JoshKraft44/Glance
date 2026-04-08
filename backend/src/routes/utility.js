const express = require('express');
const utilityService = require('../services/utility');

const router = express.Router();

// GET /job-titles
router.get('/job-titles', (_req, res) => {
    const result = utilityService.getJobTitles();
    res.json(result);
});

module.exports = router;