const pool = require('../../db/db');
const { deleteFile } = require('./upload');

async function updateUserRole(userId, userType) {
  const result = await pool.query(
    `UPDATE users
    SET user_type = $2
    WHERE user_id = $1
    RETURNING user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, admin_notes, created_at`,
    [userId, userType]
  );

  return result.rows[0] || null;
}

async function banUser(userId, reason) {
  const result = await pool.query(
    `UPDATE users
    SET is_banned = TRUE, banned_at = NOW(), ban_reason = $2
    WHERE user_id = $1 AND user_type != 'admin'
    RETURNING user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, admin_notes, created_at`,
    [userId, reason || null]
  );

  return result.rows[0] || null;
}

async function unbanUser(userId) {
  const result = await pool.query(
    `UPDATE users
    SET is_banned = FALSE, banned_at = NULL, ban_reason = NULL
    WHERE user_id = $1
    RETURNING user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, admin_notes, created_at`,
    [userId]
  );

  return result.rows[0] || null;
}

async function updateReputation(userId, reputation) {
  const result = await pool.query(
    `UPDATE users SET reputation = $2 WHERE user_id = $1 AND user_type != 'admin'
     RETURNING user_id, email, user_type, reputation, is_banned`,
    [userId, reputation]
  );
  return result.rows[0] || null;
}

async function getUser(userId) {
  const result = await pool.query(
    `SELECT user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, admin_notes, created_at
     FROM users
     WHERE user_id = $1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function updateAdminNotes(userId, notes) {
  const result = await pool.query(
    `UPDATE users
     SET admin_notes = $2
     WHERE user_id = $1
     RETURNING user_id, admin_notes`,
    [userId, notes || null]
  );

  return result.rows[0] || null;
}

async function listUsers({ banned } = {}) {
  let query = `SELECT user_id, email, user_type, reputation, is_banned, banned_at, ban_reason, admin_notes, created_at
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

async function getResumesByUser(userId) {
  const result = await pool.query(
    `SELECT r.resume_id, r.version, r.file_url, r.aggregated_score, r.upload_date,
            g.job_title, g.group_id
     FROM resumes r
     JOIN resume_groups g ON g.group_id = r.group_id
     WHERE g.owner_id = $1
     ORDER BY g.job_title, r.version ASC`,
    [userId]
  );
  return result.rows;
}

async function deleteReview(reviewId) {
  const result = await pool.query(
    `DELETE FROM reviews WHERE review_id = $1 RETURNING review_id, resume_id`,
    [reviewId]
  );
  return result.rows[0] || null;
}

async function deleteResume(resumeId) {
  const result = await pool.query(
    `DELETE FROM resumes WHERE resume_id = $1 RETURNING resume_id, file_url`,
    [resumeId]
  );
  const deleted = result.rows[0];
  if (!deleted) return null;

  deleteFile(deleted.file_url).catch((err) => {
    console.error('File delete failed after admin resume removal:', err);
  });

  return deleted;
}

module.exports = {
  updateUserRole,
  banUser,
  unbanUser,
  getUser,
  updateAdminNotes,
  updateReputation,
  listUsers,
  getResumesByUser,
  deleteReview,
  deleteResume
};
