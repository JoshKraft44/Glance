const express = require('express');
const requireAuth = require('../middleware/auth');
const requireAdmin = require('../middleware/admin');
const flagService = require('../services/flags');
const { logAction } = require('../services/adminLogs');

const router = express.Router();

router.post('/flags', requireAuth, async (req, res, next) => {
  try {
    const { targetType, targetId, reason } = req.body;

    if (!flagService.VALID_TARGET_TYPES.includes(targetType)) {
      return res.status(400).json({ error: 'targetType must be user, resume, or review' });
    }

    if (!targetId) {
      return res.status(400).json({ error: 'targetId is required' });
    }

    const flag = await flagService.createFlag(req.user.user_id, targetType, targetId, reason);
    return res.status(201).json(flag);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'You have already flagged this content' });
    }
    return next(err);
  }
});

router.get('/admin/flags', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.query;
    const flags = await flagService.listFlags({ status });
    return res.json(flags);
  } catch (err) {
    return next(err);
  }
});

router.put('/admin/flags/:flagId', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!['reviewed', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'status must be reviewed or dismissed' });
    }

    const flag = await flagService.updateFlagStatus(req.params.flagId, status);

    if (!flag) {
      return res.status(404).json({ error: 'Flag not found' });
    }

    const action = status === 'reviewed' ? 'flag_reviewed' : 'flag_dismissed';
    await logAction(req.user.user_id, action, flag.flag_id, null);
    return res.json(flag);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
