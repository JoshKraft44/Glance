function checkNotBanned(req, res, next) {
  if (req.user?.is_banned) {
    return res.status(403).json({ error: 'Your account has been suspended' });
  }

  return next();
}

module.exports = checkNotBanned;
