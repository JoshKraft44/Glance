const { auth } = require('express-oauth2-jwt-bearer');
const pool = require('../../db/db');

// Verifies the Auth0 JWT token on incoming requests.
// AUTH0_DOMAIN and AUTH0_AUDIENCE must be set in .env
const verifyToken = auth({
  audience: process.env.AUTH0_AUDIENCE,
  issuerBaseURL: `https://${process.env.AUTH0_DOMAIN}`,
});

// Full auth middleware:
// 1. Verifies the JWT token via Auth0
// 2. Looks up the matching user in our database
// 3. Attaches the user to req.user for use in route handlers
const authMiddleware = async (req, res, next) => {
  try {
    // Step 1: verify token
    await new Promise((resolve, reject) => {
      verifyToken(req, res, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Step 2: extract Auth0 user ID from the verified token payload
    const googleId = req.auth.payload.sub;

    // Step 3: look up the user in our database
    const result = await pool.query(
      'SELECT user_id, email, user_type, reputation FROM users WHERE google_id = $1',
      [googleId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Attach to req.user so routes can use req.user.id, req.user.reputation, etc.
    req.user = {
      id:         result.rows[0].user_id,
      email:      result.rows[0].email,
      userType:   result.rows[0].user_type,
      reputation: result.rows[0].reputation,
    };

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

module.exports = authMiddleware;
