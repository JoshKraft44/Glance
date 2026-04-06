const express = require('express');
const requireAdmin = require('../middleware/admin');
const adminService = require('../services/admin');
const { grantBadge } = require('../services/badges');

const router = express.Router();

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
      return res.status(404).json({
        error: 'User not found'
      });
    }

    if (userType === 'recruiter') {
      grantBadge(req.params.userId, 'VERIFIED_PRO').catch((err) => {
        console.error('Verified Pro badge grant failed:', err);
      });
    }

    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
