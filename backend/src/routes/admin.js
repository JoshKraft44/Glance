const express = require('express');
const requireAdmin = require('../middleware/admin');
const adminService = require('../services/admin');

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

    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
