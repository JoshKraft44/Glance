const express = require('express');
const requireAuth = require('../middleware/auth');
const authService = require('../services/auth');

const router = express.Router();
const { passport } = authService;

function ensureGoogleAuthConfigured(req, res, next) {
  if (!authService.isGoogleAuthConfigured()) {
    return res.status(503).json({
      error: 'Google OAuth is not configured'
    });
  }

  return next();
}

router.get(
  '/google',
  ensureGoogleAuthConfigured,
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get(
  '/google/callback',
  ensureGoogleAuthConfigured,
  passport.authenticate('google', {
    failureRedirect: `${authService.getFrontendUrl()}?auth=failed`
  }),
  (req, res) => {
    res.redirect(authService.getFrontendUrl());
  }
);

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    user: req.user
  });
});

router.post('/logout', requireAuth, (req, res, next) => {
  req.logout((logoutErr) => {
    if (logoutErr) {
      return next(logoutErr);
    }

    return req.session.destroy((sessionErr) => {
      if (sessionErr) {
        return next(sessionErr);
      }

      res.clearCookie('connect.sid');
      return res.status(204).end();
    });
  });
});

module.exports = router;
