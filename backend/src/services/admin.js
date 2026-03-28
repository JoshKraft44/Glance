const pool = require('../../db/db');

async function updateUserRole(userId, userType) {
  const result = await pool.query(
    `UPDATE users
    SET user_type = $2
    WHERE user_id = $1
    RETURNING user_id, email, user_type, reputation, created_at`,
    [userId, userType]
  );

  return result.rows[0] || null;
}

module.exports = {
  updateUserRole
};
