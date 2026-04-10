const pool = require('../../db/db');

async function submitVerification(userId, { linkedinUrl, company, jobTitle }) {
  const result = await pool.query(
    `INSERT INTO recruiter_verifications (user_id, linkedin_url, company, job_title)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id) DO UPDATE
      SET linkedin_url = EXCLUDED.linkedin_url,
          company = EXCLUDED.company,
          job_title = EXCLUDED.job_title,
          status = 'pending',
          reviewed_at = NULL,
          created_at = NOW()
    RETURNING verification_id, user_id, linkedin_url, company, job_title, status, created_at`,
    [userId, linkedinUrl || null, company, jobTitle]
  );

  return result.rows[0];
}

async function getVerification(userId) {
  const result = await pool.query(
    `SELECT verification_id, user_id, linkedin_url, company, job_title, status, created_at, reviewed_at
    FROM recruiter_verifications
    WHERE user_id = $1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function listVerifications({ status } = {}) {
  let query = `SELECT verification_id, user_id, linkedin_url, company, job_title, status, created_at, reviewed_at
    FROM recruiter_verifications`;

  if (status) {
    query += ` WHERE status = $1 ORDER BY created_at ASC`;
    const result = await pool.query(query, [status]);
    return result.rows;
  }

  query += ` ORDER BY created_at ASC`;
  const result = await pool.query(query);
  return result.rows;
}

async function updateVerificationStatus(verificationId, status) {
  const result = await pool.query(
    `UPDATE recruiter_verifications
    SET status = $2, reviewed_at = NOW()
    WHERE verification_id = $1
    RETURNING verification_id, user_id, linkedin_url, company, job_title, status, created_at, reviewed_at`,
    [verificationId, status]
  );

  return result.rows[0] || null;
}

async function getAggregatedTrends() {
  const overallResult = await pool.query(
    `SELECT
      COUNT(*) AS total_reviews,
      ROUND(AVG(CASE WHEN verdict = 'pass' THEN 100.0 ELSE 0.0 END), 1) AS overall_pass_rate
    FROM reviews`
  );

  const byJobTitleResult = await pool.query(
    `SELECT
      g.job_title,
      COUNT(rv.review_id) AS total_reviews,
      ROUND(AVG(CASE WHEN rv.verdict = 'pass' THEN 100.0 ELSE 0.0 END), 1) AS pass_rate
    FROM reviews rv
    JOIN resumes r ON r.resume_id = rv.resume_id
    JOIN resume_groups g ON g.group_id = r.group_id
    GROUP BY g.job_title
    ORDER BY total_reviews DESC
    LIMIT 10`
  );

  const recruiterVsStandardResult = await pool.query(
    `SELECT
      u.user_type,
      COUNT(rv.review_id) AS total_reviews,
      ROUND(AVG(CASE WHEN rv.verdict = 'pass' THEN 100.0 ELSE 0.0 END), 1) AS pass_rate
    FROM reviews rv
    JOIN users u ON u.user_id = rv.reviewer_id
    WHERE u.user_type IN ('standard', 'recruiter')
    GROUP BY u.user_type`
  );

  return {
    overall: overallResult.rows[0],
    byJobTitle: byJobTitleResult.rows,
    byReviewerType: recruiterVsStandardResult.rows
  };
}

module.exports = {
  submitVerification,
  getVerification,
  listVerifications,
  updateVerificationStatus,
  getAggregatedTrends
};
