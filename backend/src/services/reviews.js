const pool = require('../../db/db');
const aggregationService = require('./aggregation');
const {
  checkScreenerBadges,
  checkStreakBadges,
  checkFirstBlood,
  checkPassRateBadges,
  checkAlwaysImproving,
  checkRecruiterBadges,
  checkConsistencyBadges,
  checkFeedbackQualityBadges,
  checkHiddenMiscBadges
} = require('./badges');

const RECRUITER_MULTIPLIER = 2.0;
const ACCURACY_WEIGHT = 0.6;
const FEEDBACK_WEIGHT = 0.3;
const VOLUME_WEIGHT = 0.1;
const TIER_WINDOW = 200;

function normalizeVerdict(verdict) {
  if (typeof verdict !== 'string') {
    return null;
  }

  const normalized = verdict.trim().toLowerCase();

  if (normalized === 'pass' || normalized === 'keep') {
    return 'pass';
  }

  if (normalized === 'fail' || normalized === 'trash') {
    return 'fail';
  }

  return null;
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function countReviewsByReviewer(reviewerId, db = pool) {
  const result = await db.query(
    `SELECT COUNT(*) AS total
     FROM reviews
     WHERE reviewer_id = $1`,
    [reviewerId]
  );

  return toNumber(result.rows[0]?.total);
}

async function updateAggregatedScore(resumeId, db = pool) {
  const result = await db.query(
    `SELECT r.verdict, u.reputation, u.user_type
     FROM reviews r
     JOIN users u ON u.user_id = r.reviewer_id
     WHERE r.resume_id = $1`,
    [resumeId]
  );

  let passWeight = 0;
  let totalWeight = 0;

  for (const row of result.rows) {
    const baseWeight = toNumber(row.reputation) + 1;
    const multiplier = row.user_type === 'recruiter' ? RECRUITER_MULTIPLIER : 1;
    const weight = baseWeight * multiplier;

    if (row.verdict === 'pass') {
      passWeight += weight;
    }

    totalWeight += weight;
  }

  const aggregatedScore = totalWeight > 0
    ? Math.round((passWeight / totalWeight) * 100)
    : 0;

  await db.query(
    `UPDATE resumes
     SET aggregated_score = $1
     WHERE resume_id = $2`,
    [aggregatedScore, resumeId]
  );

  return aggregatedScore;
}

async function recalculateReputation(reviewerId, db = pool) {
  const accuracyResult = await db.query(
    `SELECT AVG(
        CASE
          WHEN r.verdict::text = consensus.majority_verdict THEN 1.0
          ELSE 0.0
        END
      ) AS accuracy_score
     FROM reviews r
     JOIN (
       SELECT
         r2.resume_id,
         CASE
           WHEN SUM(CASE WHEN r2.verdict = 'pass' THEN u.reputation + 1 ELSE 0 END)
             >= SUM(CASE WHEN r2.verdict = 'fail' THEN u.reputation + 1 ELSE 0 END)
           THEN 'pass'
           ELSE 'fail'
         END AS majority_verdict
       FROM reviews r2
       JOIN users u ON u.user_id = r2.reviewer_id
       GROUP BY r2.resume_id
     ) consensus ON consensus.resume_id = r.resume_id
     WHERE r.reviewer_id = $1`,
    [reviewerId]
  );

  const feedbackResult = await db.query(
    `SELECT AVG(
        CASE feedback_rating
          WHEN 'up' THEN 1.0
          WHEN 'neutral' THEN 0.5
          WHEN 'down' THEN 0.0
          ELSE 0.5
        END
      ) AS feedback_score
     FROM reviews
     WHERE reviewer_id = $1
       AND feedback_rating IS NOT NULL`,
    [reviewerId]
  );

  const totalReviews = await countReviewsByReviewer(reviewerId, db);
  const accuracyScore = toNumber(accuracyResult.rows[0]?.accuracy_score);
  const feedbackScore = toNumber(feedbackResult.rows[0]?.feedback_score, 0.5);
  const volumeScore = Math.min(totalReviews / 100, 1);

  const reputation = Math.round(
    (
      accuracyScore * ACCURACY_WEIGHT +
      feedbackScore * FEEDBACK_WEIGHT +
      volumeScore * VOLUME_WEIGHT
    ) * 1000
  );

  await db.query(
    `UPDATE users
     SET reputation = $1
     WHERE user_id = $2`,
    [reputation, reviewerId]
  );

  return reputation;
}

async function findNextResume(userId, reviewerReputation, useTierWindow, industry) {
  // Parameter slots: $1=userId, then conditionally $2=reputation $3=tierWindow, then optionally $N=industry
  const baseParams = useTierWindow
    ? [userId, reviewerReputation, TIER_WINDOW]
    : [userId];

  const tierClause = useTierWindow
    ? 'AND ABS(owner.reputation - $2) <= $3'
    : '';

  let industryClause = '';
  let params = baseParams;
  if (industry) {
    params = [...baseParams, industry];
    industryClause = `AND g.industry = $${params.length}`;
  }

  const orderClause = useTierWindow
    ? `ORDER BY
         COUNT(rv.review_id) ASC,
         ABS(owner.reputation - $2) ASC,
         r.upload_date ASC,
         RANDOM()`
    : `ORDER BY
         COUNT(rv.review_id) ASC,
         r.upload_date ASC,
         RANDOM()`;

  const result = await pool.query(
    `SELECT
        r.resume_id,
        r.group_id,
        r.version,
        r.file_url,
        r.aggregated_score,
        r.aggregated_feedback,
        r.upload_date,
        g.job_title,
        g.industry,
        g.owner_id,
        COUNT(rv.review_id) AS review_count
     FROM resumes r
     JOIN resume_groups g ON g.group_id = r.group_id
     JOIN users owner ON owner.user_id = g.owner_id
     LEFT JOIN reviews rv ON rv.resume_id = r.resume_id
     WHERE g.owner_id <> $1
       AND NOT EXISTS (
         SELECT 1
         FROM reviews existing
         WHERE existing.resume_id = r.resume_id
           AND existing.reviewer_id = $1
       )
       ${tierClause}
       ${industryClause}
     GROUP BY
       r.resume_id,
       r.group_id,
       r.version,
       r.file_url,
       r.aggregated_score,
       r.aggregated_feedback,
       r.upload_date,
       g.job_title,
       g.industry,
       g.owner_id,
       owner.reputation
     ${orderClause}
     LIMIT 1`,
    params
  );

  return result.rows[0] || null;
}

async function getReviewerIndustry(userId) {
  // Use the industry from the reviewer's own most recent uploaded resume as their sector
  const result = await pool.query(
    `SELECT industry
     FROM resume_groups
     WHERE owner_id = $1
       AND industry IS NOT NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId]
  );
  return result.rows[0]?.industry || null;
}

async function getNextResumeForReview(userId) {
  const userResult = await pool.query(
    `SELECT reputation
     FROM users
     WHERE user_id = $1`,
    [userId]
  );

  const reviewerReputation = toNumber(userResult.rows[0]?.reputation);
  const reviewerIndustry = await getReviewerIndustry(userId);

  // 1. Try same industry + reputation tier
  if (reviewerIndustry) {
    let resume = await findNextResume(userId, reviewerReputation, true, reviewerIndustry);
    if (resume) return resume;

    // 2. Try same industry, any reputation tier
    resume = await findNextResume(userId, reviewerReputation, false, reviewerIndustry);
    if (resume) return resume;
  }

  // 3. Fall back to any industry + reputation tier
  let resume = await findNextResume(userId, reviewerReputation, true, null);
  if (!resume) {
    // 4. Any industry, any reputation tier
    resume = await findNextResume(userId, reviewerReputation, false, null);
  }

  return resume;
}

async function createReview(userId, resumeId, verdict, feedback, reviewDuration) {
  const normalizedVerdict = normalizeVerdict(verdict);

  if (!normalizedVerdict) {
    return { error: 'invalid_verdict' };
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const resumeResult = await client.query(
      `SELECT r.resume_id, g.owner_id
       FROM resumes r
       JOIN resume_groups g ON g.group_id = r.group_id
       WHERE r.resume_id = $1`,
      [resumeId]
    );

    const resume = resumeResult.rows[0];

    if (!resume) {
      await client.query('ROLLBACK');
      return { error: 'not_found' };
    }

    if (resume.owner_id === userId) {
      await client.query('ROLLBACK');
      return { error: 'self_review_not_allowed' };
    }

    const existingReviewResult = await client.query(
      `SELECT review_id
       FROM reviews
       WHERE resume_id = $1 AND reviewer_id = $2`,
      [resumeId, userId]
    );

    if (existingReviewResult.rows[0]) {
      await client.query('ROLLBACK');
      return { error: 'already_reviewed' };
    }

    const insertResult = await client.query(
      `INSERT INTO reviews (resume_id, reviewer_id, verdict, feedback, review_duration)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING review_id, resume_id, reviewer_id, verdict, feedback, feedback_rating, review_duration, created_at`,
      [resumeId, userId, normalizedVerdict, feedback, reviewDuration]
    );

    const aggregatedScore = await updateAggregatedScore(resumeId, client);
    const totalReviews = await countReviewsByReviewer(userId, client);

    let updatedReputation = null;
    if (totalReviews % 10 === 0) {
      updatedReputation = await recalculateReputation(userId, client);
    }

    await client.query('COMMIT');

    aggregationService.aggregateResumeFeedback(resumeId).catch((err) => {
      console.error('Aggregation failed:', err);
    });

    // Badge checks run outside the transaction — failures never affect the review
    const [
      firstBlood,
      streakBadges,
      screenerBadges,
      recruiterBadges,
      consistencyBadges,
      qualityBadges,
      hiddenBadges,
      passRateBadges,
      alwaysImproving
    ] = await Promise.all([
      checkFirstBlood(userId, resumeId).catch(() => null),
      checkStreakBadges(userId, normalizedVerdict).catch(() => []),
      checkScreenerBadges(userId, totalReviews).catch(() => []),
      checkRecruiterBadges(userId, totalReviews).catch(() => []),
      checkConsistencyBadges(userId).catch(() => []),
      checkFeedbackQualityBadges(userId).catch(() => []),
      checkHiddenMiscBadges(userId).catch(() => []),
      checkPassRateBadges(resumeId, resume.owner_id).catch(() => []),
      checkAlwaysImproving(resume.owner_id, resumeId).catch(() => null),
    ]);

    const newBadges = [
      ...(firstBlood ? [firstBlood] : []),
      ...streakBadges,
      ...screenerBadges,
      ...recruiterBadges,
      ...consistencyBadges,
      ...qualityBadges,
      ...hiddenBadges,
      ...passRateBadges,
      ...(alwaysImproving ? [alwaysImproving] : []),
    ];

    return {
      review: insertResult.rows[0],
      reviewId: insertResult.rows[0].review_id,
      aggregatedScore,
      updatedReputation,
      newBadges
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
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
    `SELECT r.review_id, r.resume_id, r.reviewer_id, r.verdict, r.feedback, r.feedback_rating, r.review_duration, r.created_at,
            u.user_type AS reviewer_type
     FROM reviews r
     JOIN users u ON u.user_id = r.reviewer_id
     WHERE r.resume_id = $1
     ORDER BY r.created_at DESC`,
    [resumeId]
  );

  return result.rows;
}

async function rateReviewFeedback(ownerId, reviewId, rating) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const reviewResult = await client.query(
      `SELECT rg.owner_id, rev.reviewer_id
       FROM reviews rev
       JOIN resumes res ON res.resume_id = rev.resume_id
       JOIN resume_groups rg ON rg.group_id = res.group_id
       WHERE rev.review_id = $1`,
      [reviewId]
    );

    if (reviewResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'not_found' };
    }

    if (reviewResult.rows[0].owner_id !== ownerId) {
      await client.query('ROLLBACK');
      return { error: 'forbidden' };
    }

    await client.query(
      `UPDATE reviews
       SET feedback_rating = $1
       WHERE review_id = $2`,
      [rating, reviewId]
    );

    const updatedReputation = await recalculateReputation(reviewResult.rows[0].reviewer_id, client);

    await client.query('COMMIT');

    // Upvote count changed — recheck feedback quality badges for the reviewer
    const reviewerId = reviewResult.rows[0].reviewer_id;
    const newBadges = await checkFeedbackQualityBadges(reviewerId).catch(() => []);

    return {
      success: true,
      updatedReputation,
      newBadges
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  normalizeVerdict,
  getNextResumeForReview,
  createReview,
  getReviewsForOwnedResume,
  rateReviewFeedback,
  updateAggregatedScore
};
