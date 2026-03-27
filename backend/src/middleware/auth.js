function isAuthenticated(req) {
  if (typeof req.isAuthenticated === 'function') {
    return req.isAuthenticated();
  }

  return Boolean(req.user);
}

function requireAuth(req, res, next) {
  if (!isAuthenticated(req)) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  return next();
}

module.exports = requireAuth;
