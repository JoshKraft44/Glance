const pool = require('../../db/db');

const aggregationService = require('./aggregation')

async function getNextResumeForReview(userId) {
  const result = await pool.query(
    `SELECT
        r.resume_id,
        r.group_id,
        r.version,
        r.file_url,
        r.aggregated_feedback,
        r.upload_date,
        COUNT(rv.review_id) AS review_count
    FROM resumes r
    JOIN resume_groups g ON g.group_id = r.group_id
    LEFT JOIN reviews rv ON rv.resume_id = r.resume_id
    WHERE g.owner_id <> $1
       AND NOT EXISTS (
         SELECT 1
         FROM reviews existing
         WHERE existing.resume_id = r.resume_id
           AND existing.reviewer_id = $1
       )
    GROUP BY r.resume_id
    ORDER BY review_count ASC, r.upload_date ASC
    LIMIT 1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function createReview(userId, resumeId, verdict, feedback, reviewDuration) {
  const resumeResult = await pool.query(
    `SELECT r.resume_id, g.owner_id
    FROM resumes r
    JOIN resume_groups g ON g.group_id = r.group_id
    WHERE r.resume_id = $1`,
    [resumeId]
  );

  const resume = resumeResult.rows[0];

  if (!resume) {
    return { error: 'not_found' };
  }

  if (resume.owner_id === userId) {
    return { error: 'self_review_not_allowed' };
  }

  const existingReviewResult = await pool.query(
    `SELECT review_id
    FROM reviews
    WHERE resume_id = $1 AND reviewer_id = $2`,
    [resumeId, userId]
  );

  if (existingReviewResult.rows[0]) {
    return { error: 'already_reviewed' };
  }

  const insertResult = await pool.query(
    `INSERT INTO reviews (resume_id, reviewer_id, verdict, feedback, review_duration)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING review_id, resume_id, reviewer_id, verdict, feedback, review_duration, created_at`,
    [resumeId, userId, verdict, feedback, reviewDuration]
  );

  // AGGREGATOR AUTO CALL
  aggregationService.aggregateResumeFeedback(resumeId).catch((err) => {
    console.error('Aggregation failed:', err);
  })

  return { review: insertResult.rows[0] };
}

async function getReviewsForOwnedResume(resumeId, ownerId) {
  const ownershipResult = await pool.query(
    `SELECT r.resume_id
    FROM resumes r
    JOIN resume_groups g ON g.group_id = r.group_id
    WHERE r.resume_id = $1 AND g.owner_id = $2`,
    [resumeId, ownerId]
  );

  if (!ownershipResult.rows[0]) {
    return null;
  }

  const result = await pool.query(
    `SELECT review_id, resume_id, reviewer_id, verdict, feedback, review_duration, created_at
    FROM reviews
    WHERE resume_id = $1
    ORDER BY created_at DESC`,
    [resumeId]
  );

  return result.rows;
}

module.exports = {
  getNextResumeForReview,
  createReview,
  getReviewsForOwnedResume
};
