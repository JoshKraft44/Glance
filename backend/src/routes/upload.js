const express = require('express');
const requireAuth = require('../middleware/auth');
const uploadService = require('../services/upload');

const router = express.Router();

const ALLOWED_CONTENT_TYPES = ['application/pdf'];

router.post('/uploads/presign', requireAuth, async (req, res, next) => {
  try {
    const { filename, contentType } = req.body;

    if (!filename || typeof filename !== 'string') {
      return res.status(400).json({ error: 'filename is required' });
    }

    if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
      return res.status(400).json({ error: 'only PDF uploads are allowed' });
    }

    const { uploadUrl, fileUrl } = await uploadService.getPresignedUploadUrl(filename, contentType);

    return res.json({ uploadUrl, fileUrl });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
