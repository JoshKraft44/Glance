const pool = require('../../db/db');

async function logAction(adminId, action, targetId, details) {
  await pool.query(
    `INSERT INTO admin_logs (admin_id, action, target_id, details)
    VALUES ($1, $2, $3, $4)`,
    [adminId, action, targetId, details || null]
  );
}

async function listLogs() {
  const result = await pool.query(
    `SELECT log_id, admin_id, action, target_id, details, created_at
    FROM admin_logs
    ORDER BY created_at DESC`
  );

  return result.rows;
}

module.exports = { logAction, listLogs };
