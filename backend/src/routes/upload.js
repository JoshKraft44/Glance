const express = require('express');
const requireAuth = require('../middleware/auth');
const { upload } = require('../services/upload');

const router = express.Router();

const BASE_URL = process.env.BACKEND_URL || 'http://localhost:8080';

router.post('/uploads', requireAuth, upload.single('file'), (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });
    const fileUrl = `${BASE_URL}/uploads/${req.file.filename}`;
    return res.json({ fileUrl });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
