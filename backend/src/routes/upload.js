const express = require('express');
const requireAuth = require('../middleware/auth');
const { upload } = require('../services/upload');

const router = express.Router();

router.post('/uploads', requireAuth, (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File must be under 10 MB' });
      }
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) return res.status(400).json({ error: 'file is required' });
    const fileUrl = `/uploads/${req.file.filename}`;
    return res.json({ fileUrl });
  });
});

module.exports = router;
