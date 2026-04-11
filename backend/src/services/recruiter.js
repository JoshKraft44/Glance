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

async function browseResumes({ industry, jobTitle, minScore, sort, limit, offset, excludeUserId }) {
  const params = [];
  const conditions = ['r.resume_id IS NOT NULL'];

  // Exclude the requester's own resumes
  if (excludeUserId) {
    params.push(excludeUserId);
    conditions.push(`g.owner_id != $${params.length}`);
  }

  if (industry) {
    params.push(industry);
    conditions.push(`g.industry = $${params.length}`);
  }

  if (jobTitle) {
    params.push(`%${jobTitle}%`);
    conditions.push(`g.job_title ILIKE $${params.length}`);
  }

  if (minScore != null && !isNaN(Number(minScore))) {
    params.push(Number(minScore));
    conditions.push(`r.aggregated_score >= $${params.length}`);
  }

  const orderBy = sort === 'reviews' ? 'review_count DESC, r.aggregated_score DESC' : 'r.aggregated_score DESC, review_count DESC';
  const limitVal = Math.min(parseInt(limit, 10) || 20, 50);
  const offsetVal = parseInt(offset, 10) || 0;
  params.push(limitVal, offsetVal);

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT
      r.resume_id,
      g.group_id,
      g.job_title,
      g.industry,
      r.aggregated_score,
      r.version,
      r.file_url,
      r.upload_date,
      COUNT(rv.review_id)::int AS review_count
    FROM resume_groups g
    JOIN LATERAL (
      SELECT resume_id, aggregated_score, version, file_url, upload_date
      FROM resumes
      WHERE group_id = g.group_id
      ORDER BY version DESC
      LIMIT 1
    ) r ON true
    LEFT JOIN reviews rv ON rv.resume_id = r.resume_id
    ${whereClause}
    GROUP BY r.resume_id, g.group_id, g.job_title, g.industry, r.aggregated_score, r.version, r.file_url, r.upload_date
    ORDER BY ${orderBy}
    LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return result.rows;
}

async function getShortlist(userId) {
  const result = await pool.query(
    `SELECT
      s.shortlist_id,
      s.resume_id,
      s.notes,
      s.created_at,
      g.job_title,
      g.industry,
      r.aggregated_score,
      r.version,
      r.file_url,
      COUNT(rv.review_id)::int AS review_count
    FROM recruiter_shortlists s
    JOIN resumes r ON r.resume_id = s.resume_id
    JOIN resume_groups g ON g.group_id = r.group_id
    LEFT JOIN reviews rv ON rv.resume_id = r.resume_id
    WHERE s.user_id = $1
    GROUP BY s.shortlist_id, s.resume_id, s.notes, s.created_at, g.job_title, g.industry, r.aggregated_score, r.version, r.file_url
    ORDER BY s.created_at DESC`,
    [userId]
  );

  return result.rows;
}

async function addToShortlist(userId, resumeId, notes) {
  const result = await pool.query(
    `INSERT INTO recruiter_shortlists (user_id, resume_id, notes)
    VALUES ($1, $2, $3)
    ON CONFLICT (user_id, resume_id) DO UPDATE SET notes = EXCLUDED.notes
    RETURNING shortlist_id, user_id, resume_id, notes, created_at`,
    [userId, resumeId, notes || null]
  );

  return result.rows[0];
}

async function updateShortlistNotes(userId, resumeId, notes) {
  const result = await pool.query(
    `UPDATE recruiter_shortlists SET notes = $3
    WHERE user_id = $1 AND resume_id = $2
    RETURNING shortlist_id, user_id, resume_id, notes, created_at`,
    [userId, resumeId, notes || null]
  );

  return result.rows[0] || null;
}

async function removeFromShortlist(userId, resumeId) {
  const result = await pool.query(
    `DELETE FROM recruiter_shortlists WHERE user_id = $1 AND resume_id = $2 RETURNING shortlist_id`,
    [userId, resumeId]
  );

  return result.rows[0] || null;
}

module.exports = {
  submitVerification,
  getVerification,
  listVerifications,
  updateVerificationStatus,
  getAggregatedTrends,
  browseResumes,
  getShortlist,
  addToShortlist,
  updateShortlistNotes,
  removeFromShortlist
};
