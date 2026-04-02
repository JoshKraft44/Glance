const pool = require('../../db/db');

const VALID_TARGET_TYPES = ['user', 'resume', 'review'];

async function createFlag(reporterId, targetType, targetId, reason) {
  const result = await pool.query(
    `INSERT INTO flags (reporter_id, target_type, target_id, reason)
    VALUES ($1, $2, $3, $4)
    RETURNING flag_id, reporter_id, target_type, target_id, reason, status, created_at`,
    [reporterId, targetType, targetId, reason || null]
  );

  return result.rows[0];
}

async function listFlags({ status } = {}) {
  let query = `SELECT flag_id, reporter_id, target_type, target_id, reason, status, created_at, reviewed_at
    FROM flags`;

  if (status) {
    query += ` WHERE status = $1 ORDER BY created_at DESC`;
    const result = await pool.query(query, [status]);
    return result.rows;
  }

  query += ` ORDER BY created_at DESC`;
  const result = await pool.query(query);
  return result.rows;
}

async function updateFlagStatus(flagId, status) {
  const result = await pool.query(
    `UPDATE flags
    SET status = $2, reviewed_at = NOW()
    WHERE flag_id = $1
    RETURNING flag_id, target_type, target_id, status, reviewed_at`,
    [flagId, status]
  );

  return result.rows[0] || null;
}

module.exports = {
  VALID_TARGET_TYPES,
  createFlag,
  listFlags,
  updateFlagStatus
};
