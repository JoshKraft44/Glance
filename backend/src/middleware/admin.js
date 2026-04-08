const requireAuth = require('./auth');

function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({
        error: 'Admin access required'
      });
    }

    return next();
  });
}

module.exports = requireAdmin;
