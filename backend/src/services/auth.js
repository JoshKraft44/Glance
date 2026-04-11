const crypto = require('crypto');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { promisify } = require('util');
const pool = require('../../db/db');

const scryptAsync = promisify(crypto.scrypt);
const isProduction = process.env.NODE_ENV === 'production';
const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const frontendUrl = stripTrailingSlash(
  getEnvValue('FRONTEND_URL', 'http://localhost:4200')
);
const callbackUrl = getOptionalEnvValue(
  'GOOGLE_CALLBACK_URL',
  'http://localhost:8080/api/auth/google/callback'
);
const sessionSecret = getEnvValue('SESSION_SECRET', 'dev-session-secret');
const sessionCookieSameSite =
  process.env.SESSION_COOKIE_SAME_SITE || 'lax';
const sessionCookieSecure =
  process.env.SESSION_COOKIE_SECURE === 'true' || isProduction;

const googleAuthConfigured = Boolean(clientId && clientSecret && callbackUrl);

function getEnvValue(name, developmentDefault) {
  const value = process.env[name];

  if (value) {
    return value;
  }

  if (isProduction) {
    throw new Error(`${name} is required in production`);
  }

  return developmentDefault;
}

function getOptionalEnvValue(name, developmentDefault) {
  const value = process.env[name];

  if (value) {
    return value;
  }

  if (isProduction) {
    return null;
  }

  return developmentDefault;
}

function stripTrailingSlash(value) {
  return typeof value === 'string' ? value.replace(/\/+$/, '') : value;
}

const sessionMiddleware = session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: sessionCookieSameSite,
    secure: sessionCookieSecure
  }
});

function toSessionUser(user) {
  return {
    user_id: user.user_id,
    email: user.email,
    user_type: user.user_type,
    reputation: user.reputation,
    is_banned: user.is_banned,
    created_at: user.created_at,
    display_name: user.display_name ?? null,
    role_title: user.role_title ?? null,
    country: user.country ?? null
  };
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function parseEmailPasswordBody(body) {
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email) {
    return { error: 'email is required' };
  }

  if (!password) {
    return { error: 'password is required' };
  }

  if (password.length < 8) {
    return { error: 'password must be at least 8 characters long' };
  }

  return { email, password };
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash) {
    return false;
  }

  const [algorithm, salt, hashedValue] = storedHash.split('$');

  if (algorithm !== 'scrypt' || !salt || !hashedValue) {
    return false;
  }

  const derivedKey = await scryptAsync(password, salt, 64);
  const storedBuffer = Buffer.from(hashedValue, 'hex');

  if (storedBuffer.length !== derivedKey.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedBuffer, derivedKey);
}

async function findUserById(userId) {
  const result = await pool.query(
    `SELECT user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at, display_name, role_title, country
    FROM users
    WHERE user_id = $1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);

  const result = await pool.query(
    `SELECT user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at, display_name, role_title, country
    FROM users
    WHERE email = $1`,
    [normalizedEmail]
  );

  return result.rows[0] || null;
}

async function createLocalUser(email, password) {
  const normalizedEmail = normalizeEmail(email);
  const passwordHash = await hashPassword(password);

  try {
    const insertResult = await pool.query(
      `INSERT INTO users (email, password_hash, user_type)
      VALUES ($1, $2, 'standard')
      RETURNING user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at`,
      [normalizedEmail, passwordHash]
    );

    return insertResult.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      return null;
    }

    throw err;
  }
}

async function authenticateLocalUser(email, password) {
  const user = await findUserByEmail(email);

  if (!user || !user.password_hash) {
    return null;
  }

  const passwordMatches = await verifyPassword(password, user.password_hash);
  return passwordMatches ? user : null;
}

async function findOrCreateGoogleUser(profile) {
  const googleId = profile.id;
  const email = normalizeEmail(profile.emails?.[0]?.value);

  if (!email) {
    throw new Error('Google account did not provide an email address');
  }

  const existingResult = await pool.query(
    `SELECT user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at
    FROM users
    WHERE google_id = $1`,
    [googleId]
  );

  if (existingResult.rows[0]) {
    return existingResult.rows[0];
  }

  const existingEmailUser = await findUserByEmail(email);

  if (existingEmailUser) {
    if (!existingEmailUser.google_id) {
      const updateResult = await pool.query(
        `UPDATE users
        SET google_id = $1
        WHERE user_id = $2
        RETURNING user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at`,
        [googleId, existingEmailUser.user_id]
      );

      return updateResult.rows[0];
    }

    return existingEmailUser;
  }

  const insertResult = await pool.query(
    `INSERT INTO users (email, google_id, user_type)
    VALUES ($1, $2, 'standard')
    RETURNING user_id, email, google_id, password_hash, user_type, reputation, is_banned, created_at`,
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
  authenticateLocalUser,
  createLocalUser,
  findUserByEmail,
  parseEmailPasswordBody,
  passport,
  sessionMiddleware,
  isGoogleAuthConfigured,
  getFrontendUrl,
  toSessionUser
};
