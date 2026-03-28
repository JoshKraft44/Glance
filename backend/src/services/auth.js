const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const pool = require('../../db/db');

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const callbackUrl =
  process.env.GOOGLE_CALLBACK_URL ||
  'http://localhost:8080/api/auth/google/callback';
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:4200';

const googleAuthConfigured = Boolean(clientId && clientSecret);

const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'dev-session-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false
  }
});

function toSessionUser(user) {
  return {
    user_id: user.user_id,
    email: user.email,
    user_type: user.user_type,
    reputation: user.reputation,
    created_at: user.created_at
  };
}

async function findUserById(userId) {
  const result = await pool.query(
    `SELECT user_id, email, google_id, user_type, reputation, created_at
     FROM users
     WHERE user_id = $1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function findOrCreateGoogleUser(profile) {
  const googleId = profile.id;
  const email = profile.emails?.[0]?.value;

  if (!email) {
    throw new Error('Google account did not provide an email address');
  }

  const existingResult = await pool.query(
    `SELECT user_id, email, google_id, user_type, reputation, created_at
     FROM users
     WHERE google_id = $1`,
    [googleId]
  );

  if (existingResult.rows[0]) {
    return existingResult.rows[0];
  }

  const insertResult = await pool.query(
    `INSERT INTO users (email, google_id, user_type)
     VALUES ($1, $2, 'standard')
     RETURNING user_id, email, google_id, user_type, reputation, created_at`,
    [email, googleId]
  );

  return insertResult.rows[0];
}

passport.serializeUser((user, done) => {
  done(null, user.user_id);
});

passport.deserializeUser(async (userId, done) => {
  try {
    const user = await findUserById(userId);

    if (!user) {
      return done(null, false);
    }

    return done(null, toSessionUser(user));
  } catch (err) {
    return done(err);
  }
});

if (googleAuthConfigured) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: clientId,
        clientSecret: clientSecret,
        callbackURL: callbackUrl
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const user = await findOrCreateGoogleUser(profile);
          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );
}

function isGoogleAuthConfigured() {
  return googleAuthConfigured;
}

function getFrontendUrl() {
  return frontendUrl;
}

module.exports = {
  passport,
  sessionMiddleware,
  isGoogleAuthConfigured,
  getFrontendUrl,
  toSessionUser
};
