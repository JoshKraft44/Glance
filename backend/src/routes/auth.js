const express = require('express');
const requireAuth = require('../middleware/auth');
const authService = require('../services/auth');

const router = express.Router();
const { passport } = authService;

function logInUser(req, user) {
  return new Promise((resolve, reject) => {
    req.login(user, (err) => {
      if (err) {
        reject(err);
        return;
      }

      resolve();
    });
  });
}

function ensureGoogleAuthConfigured(req, res, next) {
  if (!authService.isGoogleAuthConfigured()) {
    return res.status(503).json({
      error: 'Google OAuth is not configured'
    });
  }

  return next();
}

router.post('/signup', async (req, res, next) => {
  try {
    const parsed = authService.parseEmailPasswordBody(req.body);

    if (parsed.error) {
      return res.status(400).json({
        error: parsed.error
      });
    }

    const user = await authService.createLocalUser(parsed.email, parsed.password);

    if (!user) {
      return res.status(409).json({
        error: 'An account with that email already exists'
      });
    }

    await logInUser(req, user);

    return res.status(201).json({
      user: authService.toSessionUser(user)
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = authService.parseEmailPasswordBody(req.body);

    if (parsed.error) {
      return res.status(400).json({
        error: parsed.error
      });
    }

    const user = await authService.authenticateLocalUser(parsed.email, parsed.password);

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    if (user.is_banned) {
      return res.status(403).json({
        error: 'Your account has been suspended'
      });
    }

    await logInUser(req, user);

    return res.json({
      user: authService.toSessionUser(user)
    });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/google',
  ensureGoogleAuthConfigured,
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get(
  '/google/callback',
  ensureGoogleAuthConfigured,
  passport.authenticate('google', {
    failureRedirect: `${authService.getFrontendUrl()}/login?auth=failed`
  }),
  (req, res) => {
    res.redirect(`${authService.getFrontendUrl()}/dashboard`);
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
