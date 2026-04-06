const pool = require('../../db/db');

async function updateUserRole(userId, userType) {
  const result = await pool.query(
    `UPDATE users
    SET user_type = $2
    WHERE user_id = $1
    RETURNING user_id, email, user_type, reputation, is_banned, created_at`,
    [userId, userType]
  );

  return result.rows[0] || null;
}

async function banUser(userId, reason) {
  const result = await pool.query(
    `UPDATE users
    SET is_banned = TRUE, banned_at = NOW(), ban_reason = $2
    WHERE user_id = $1 AND user_type != 'admin'
    RETURNING user_id, email, user_type, reputation, is_banned, banned_at, ban_reason`,
    [userId, reason || null]
  );

  return result.rows[0] || null;
}

async function unbanUser(userId) {
  const result = await pool.query(
    `UPDATE users
    SET is_banned = FALSE, banned_at = NULL, ban_reason = NULL
    WHERE user_id = $1
    RETURNING user_id, email, user_type, reputation, is_banned`,
    [userId]
  );

  return result.rows[0] || null;
}

async function listUsers({ banned } = {}) {
  let query = `SELECT user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, created_at
    FROM users`;

  if (banned === true) {
    query += ` WHERE is_banned = TRUE`;
  } else if (banned === false) {
    query += ` WHERE is_banned = FALSE`;
  }

  query += ` ORDER BY created_at DESC`;

  const result = await pool.query(query);
  return result.rows;
}

module.exports = {
  updateUserRole,
  banUser,
  unbanUser,
  listUsers
};
