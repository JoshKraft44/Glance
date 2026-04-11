const express = require('express');
const requireAdmin = require('../middleware/admin');
const adminService = require('../services/admin');
const { grantBadge } = require('../services/badges');
const { logAction, listLogs } = require('../services/adminLogs');
const { updateAggregatedScore } = require('../services/reviews');

const router = express.Router();

router.get('/admin/users', requireAdmin, async (req, res, next) => {
  try {
    const { banned } = req.query;
    const filter = banned === 'true' ? true : banned === 'false' ? false : undefined;
    const users = await adminService.listUsers({ banned: filter });
    return res.json(users);
  } catch (err) {
    return next(err);
  }
});

function parseUserType(body) {
  const userType = body?.userType;

  if (!['standard', 'recruiter'].includes(userType)) {
    return null;
  }

  return userType;
}

function parseAdminNotes(body) {
  const notes = body?.notes;

  if (notes === undefined || notes === null || notes === '') {
    return null;
  }

  if (typeof notes !== 'string') {
    return undefined;
  }

  const trimmed = notes.trim();
  return trimmed || null;
}

router.put('/admin/users/:userId/role', requireAdmin, async (req, res, next) => {
  try {
    const userType = parseUserType(req.body);

    if (!userType) {
      return res.status(400).json({
        error: 'userType must be standard or recruiter'
      });
    }

    const user = await adminService.updateUserRole(req.params.userId, userType);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (userType === 'recruiter') {
      grantBadge(req.params.userId, 'VERIFIED_PRO').catch((err) => {
        console.error('Verified Pro badge grant failed:', err);
      });
    }

    await logAction(req.user.user_id, 'role_change', user.user_id, `role set to ${userType}`);

    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.put('/admin/users/:userId/ban', requireAdmin, async (req, res, next) => {
  try {
    const user = await adminService.banUser(req.params.userId, req.body?.reason);

    if (!user) {
      return res.status(404).json({ error: 'User not found or cannot ban an admin' });
    }

    await logAction(req.user.user_id, 'ban', user.user_id, req.body?.reason || null);
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.put('/admin/users/:userId/unban', requireAdmin, async (req, res, next) => {
  try {
    const user = await adminService.unbanUser(req.params.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAction(req.user.user_id, 'unban', user.user_id, null);
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/users/:userId', requireAdmin, async (req, res, next) => {
  try {
    const user = await adminService.getUser(req.params.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.put('/admin/users/:userId/reputation', requireAdmin, async (req, res, next) => {
  try {
    const reputation = req.body?.reputation;
    if (!Number.isInteger(reputation) || reputation < 0) {
      return res.status(400).json({ error: 'reputation must be a non-negative integer' });
    }
    const user = await adminService.updateReputation(req.params.userId, reputation);
    if (!user) return res.status(404).json({ error: 'User not found or cannot modify admin reputation' });
    await logAction(req.user.user_id, 'role_change', user.user_id, `reputation set to ${reputation}`);
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.put('/admin/users/:userId/notes', requireAdmin, async (req, res, next) => {
  try {
    const notes = parseAdminNotes(req.body);

    if (notes === undefined) {
      return res.status(400).json({ error: 'notes must be a string or null' });
    }

    const result = await adminService.updateAdminNotes(req.params.userId, notes);

    if (!result) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/users/:userId/resumes', requireAdmin, async (req, res, next) => {
  try {
    const resumes = await adminService.getResumesByUser(req.params.userId);
    return res.json(resumes);
  } catch (err) {
    return next(err);
  }
});

router.delete('/admin/resumes/:resumeId', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await adminService.deleteResume(req.params.resumeId);

    if (!deleted) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    logAction(req.user.user_id, 'resume_deleted', deleted.resume_id, null).catch((err) => {
      console.error('Failed to log resume_deleted action:', err);
    });
    return res.json({ deleted: true, resume_id: deleted.resume_id });
  } catch (err) {
    return next(err);
  }
});

router.delete('/admin/reviews/:reviewId', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await adminService.deleteReview(req.params.reviewId);

    if (!deleted) {
      return res.status(404).json({ error: 'Review not found' });
    }

    await updateAggregatedScore(deleted.resume_id);
    logAction(req.user.user_id, 'review_deleted', deleted.review_id, null).catch((err) => {
      console.error('Failed to log review_deleted action:', err);
    });
    return res.json({ deleted: true, review_id: deleted.review_id });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/logs', requireAdmin, async (req, res, next) => {
  try {
    const logs = await listLogs();
    return res.json(logs);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
