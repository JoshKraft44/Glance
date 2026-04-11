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
  let query = `
    SELECT
      f.flag_id, f.reporter_id, f.target_type, f.target_id, f.reason, f.status, f.created_at, f.reviewed_at,
      CASE WHEN f.target_type = 'resume' THEN r.file_url ELSE NULL END AS file_url,
      COALESCE(
        CASE WHEN f.target_type = 'user'   THEN u_direct.user_id   END,
        CASE WHEN f.target_type = 'resume' THEN u_owner.user_id    END,
        CASE WHEN f.target_type = 'review' THEN u_reviewer.user_id END
      ) AS target_user_id,
      COALESCE(
        CASE WHEN f.target_type = 'user'   THEN u_direct.email   END,
        CASE WHEN f.target_type = 'resume' THEN u_owner.email    END,
        CASE WHEN f.target_type = 'review' THEN u_reviewer.email END
      ) AS target_email,
      COALESCE(
        CASE WHEN f.target_type = 'user'   THEN u_direct.is_banned   END,
        CASE WHEN f.target_type = 'resume' THEN u_owner.is_banned    END,
        CASE WHEN f.target_type = 'review' THEN u_reviewer.is_banned END
      ) AS target_is_banned,
      COALESCE(
        CASE WHEN f.target_type = 'user'   THEN u_direct.user_type   END,
        CASE WHEN f.target_type = 'resume' THEN u_owner.user_type    END,
        CASE WHEN f.target_type = 'review' THEN u_reviewer.user_type END
      ) AS target_user_type,
      CASE WHEN f.target_type = 'review' THEN rv.resume_id END AS review_resume_id,
      CASE WHEN f.target_type = 'review' THEN rg_review.job_title END AS review_job_title
    FROM flags f
    LEFT JOIN users u_direct     ON f.target_type = 'user'   AND u_direct.user_id = f.target_id
    LEFT JOIN resumes r          ON f.target_type = 'resume' AND r.resume_id = f.target_id
    LEFT JOIN resume_groups g    ON r.group_id = g.group_id
    LEFT JOIN users u_owner      ON f.target_type = 'resume' AND u_owner.user_id = g.owner_id
    LEFT JOIN reviews rv         ON f.target_type = 'review' AND rv.review_id = f.target_id
    LEFT JOIN resumes r_review   ON f.target_type = 'review' AND r_review.resume_id = rv.resume_id
    LEFT JOIN resume_groups rg_review ON r_review.group_id = rg_review.group_id
    LEFT JOIN users u_reviewer   ON f.target_type = 'review' AND u_reviewer.user_id = rv.reviewer_id`;

  if (status) {
    query += ` WHERE f.status = $1 ORDER BY f.created_at DESC`;
    const result = await pool.query(query, [status]);
    return result.rows;
  }

  query += ` ORDER BY f.created_at DESC`;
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
