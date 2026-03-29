const express = require('express');
const router = express.Router();
const pool = require('../../db/db');

const RECRUITER_MULTIPLIER = 2.0;

// Reputation weights
const ACCURACY_WEIGHT = 0.60;
const FEEDBACK_WEIGHT = 0.30;
const VOLUME_WEIGHT   = 0.10;

// Recalculate and update reputation for a reviewer.
// Called every 10 reviews submitted by that user.
async function recalculateReputation(reviewerId) {
  // --- Accuracy score ---
  // For each resume this reviewer has reviewed, compare their verdict
  // against the weighted consensus of all other reviewers on that resume.
  // Consensus = sum of (verdict_weight * reviewer_reputation) across all reviews.
  // Agreement adds to accuracy, disagreement subtracts.
  const accuracyResult = await pool.query(`
    SELECT
      AVG(CASE
        WHEN r.verdict = consensus.majority_verdict THEN 1.0
        ELSE 0.0
      END) AS accuracy_score
    FROM reviews r
    JOIN (
      SELECT
        resume_id,
        CASE
          WHEN SUM(CASE WHEN r2.verdict = 'keep' THEN u.reputation + 1 ELSE 0 END)
             > SUM(CASE WHEN r2.verdict = 'trash' THEN u.reputation + 1 ELSE 0 END)
          THEN 'keep'
          ELSE 'trash'
        END AS majority_verdict
      FROM reviews r2
      JOIN users u ON u.user_id = r2.reviewer_id
      GROUP BY resume_id
    ) consensus ON consensus.resume_id = r.resume_id
    WHERE r.reviewer_id = $1
  `, [reviewerId]);

  const accuracyScore = parseFloat(accuracyResult.rows[0]?.accuracy_score ?? 0);

  // --- Feedback rating score ---
  // Average of ratings given by resume owners on this reviewer's feedback.
  // up = 1.0, neutral = 0.5, down = 0.0
  const feedbackResult = await pool.query(`
    SELECT AVG(
      CASE feedback_rating
        WHEN 'up'      THEN 1.0
        WHEN 'neutral' THEN 0.5
        WHEN 'down'    THEN 0.0
        ELSE 0.5
      END
    ) AS feedback_score
    FROM reviews
    WHERE reviewer_id = $1
      AND feedback_rating IS NOT NULL
  `, [reviewerId]);

  const feedbackScore = parseFloat(feedbackResult.rows[0]?.feedback_score ?? 0.5);

  // --- Volume score ---
  // Normalized against 100 reviews as a soft cap (beyond 100 gives diminishing returns)
  const volumeResult = await pool.query(`
    SELECT COUNT(*) AS total FROM reviews WHERE reviewer_id = $1
  `, [reviewerId]);

  const totalReviews = parseInt(volumeResult.rows[0]?.total ?? 0);
  const volumeScore = Math.min(totalReviews / 100, 1.0);

  // --- Weighted reputation score (0.0 – 1.0, scaled to 0 – 1000) ---
  const rawScore = (
    accuracyScore  * ACCURACY_WEIGHT +
    feedbackScore  * FEEDBACK_WEIGHT +
    volumeScore    * VOLUME_WEIGHT
  );
  const reputation = Math.round(rawScore * 1000);

  await pool.query(
    'UPDATE users SET reputation = $1 WHERE user_id = $2',
    [reputation, reviewerId]
  );

  return reputation;
}

// POST /api/reviews
// Submit a verdict for a resume.
// Body: { resumeId, verdict, feedback, reviewDuration }
router.post('/', async (req, res) => {
  const { resumeId, verdict, feedback, reviewDuration } = req.body;
  const reviewerId = req.user.id; // set by auth middleware

  if (!resumeId || !verdict || reviewDuration == null) {
    return res.status(400).json({ error: 'resumeId, verdict, and reviewDuration are required' });
  }

  try {
    const result = await pool.query(`
      INSERT INTO reviews (resume_id, reviewer_id, verdict, feedback, review_duration)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING review_id
    `, [resumeId, reviewerId, verdict, feedback ?? null, reviewDuration]);

    const reviewId = result.rows[0].review_id;

    // Check if this is a multiple of 10 — if so, recalculate reputation
    const countResult = await pool.query(
      'SELECT COUNT(*) AS total FROM reviews WHERE reviewer_id = $1',
      [reviewerId]
    );
    const total = parseInt(countResult.rows[0].total);

    let updatedReputation = null;
    if (total % 10 === 0) {
      updatedReputation = await recalculateReputation(reviewerId);
    }

    // Recalculate aggregated score for this resume using weighted verdicts
    await updateAggregatedScore(resumeId);

    res.status(201).json({
      reviewId,
      updatedReputation
    });
  } catch (err) {
    console.error('POST /api/reviews error:', err);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Recalculate and store the aggregated pass rate for a resume.
// Each reviewer's verdict is weighted by their reputation.
// Recruiters get RECRUITER_MULTIPLIER applied on top.
async function updateAggregatedScore(resumeId) {
  const result = await pool.query(`
    SELECT
      r.verdict,
      u.reputation,
      u.user_type
    FROM reviews r
    JOIN users u ON u.user_id = r.reviewer_id
    WHERE r.resume_id = $1
  `, [resumeId]);

  let keepWeight = 0;
  let totalWeight = 0;

  for (const row of result.rows) {
    const base = row.reputation + 1; // +1 so new users (rep=0) still count
    const multiplier = row.user_type === 'recruiter' ? RECRUITER_MULTIPLIER : 1.0;
    const weight = base * multiplier;

    if (row.verdict === 'keep') keepWeight += weight;
    totalWeight += weight;
  }

  const score = totalWeight > 0 ? Math.round((keepWeight / totalWeight) * 100) : 0;

  await pool.query(
    'UPDATE resumes SET aggregated_feedback = $1 WHERE resume_id = $2',
    [score.toString(), resumeId]
  );
}

// GET /api/reviews/next
// Returns the next resume for this reviewer to review.
// Matches reviewer reputation tier to resume owner reputation tier.
router.get('/next', async (req, res) => {
  const reviewerId = req.user.id; // set by auth middleware

  try {
    const userResult = await pool.query(
      'SELECT reputation FROM users WHERE user_id = $1',
      [reviewerId]
    );
    const reviewerRep = parseFloat(userResult.rows[0]?.reputation ?? 0);

    // Tier window: match resumes whose owner is within ±200 reputation points.
    // Falls back to any unreviewed resume if none found in window.
    const tierWindow = 200;

    const result = await pool.query(`
      SELECT res.resume_id, res.file_url, rg.job_title, rg.owner_id
      FROM resumes res
      JOIN resume_groups rg ON rg.group_id = res.group_id
      JOIN users owner ON owner.user_id = rg.owner_id
      WHERE res.resume_id NOT IN (
        SELECT resume_id FROM reviews WHERE reviewer_id = $1
      )
      AND rg.owner_id != $1
      AND ABS(owner.reputation - $2) <= $3
      ORDER BY RANDOM()
      LIMIT 1
    `, [reviewerId, reviewerRep, tierWindow]);

    if (result.rows.length === 0) {
      // Fallback: any resume not yet reviewed by this user
      const fallback = await pool.query(`
        SELECT res.resume_id, res.file_url, rg.job_title
        FROM resumes res
        JOIN resume_groups rg ON rg.group_id = res.group_id
        WHERE res.resume_id NOT IN (
          SELECT resume_id FROM reviews WHERE reviewer_id = $1
        )
        AND rg.owner_id != $1
        ORDER BY RANDOM()
        LIMIT 1
      `, [reviewerId]);

      if (fallback.rows.length === 0) {
        return res.status(404).json({ message: 'No resumes available for review' });
      }

      return res.json(fallback.rows[0]);
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /api/reviews/next error:', err);
    res.status(500).json({ error: 'Failed to fetch next resume' });
  }
});

// PATCH /api/reviews/:reviewId/rating
// Resume owner rates the feedback left on their resume.
// Body: { rating: 'up' | 'neutral' | 'down' }
// Only the owner of the resume being reviewed can submit this.
router.patch('/:reviewId/rating', async (req, res) => {
  const { reviewId } = req.params;
  const { rating } = req.body;
  const requesterId = req.user.id; // set by auth middleware

  if (!['up', 'neutral', 'down'].includes(rating)) {
    return res.status(400).json({ error: "rating must be 'up', 'neutral', or 'down'" });
  }

  try {
    // Confirm the requester owns the resume this review belongs to
    const ownerCheck = await pool.query(`
      SELECT rg.owner_id
      FROM reviews rev
      JOIN resumes res ON res.resume_id = rev.resume_id
      JOIN resume_groups rg ON rg.group_id = res.group_id
      WHERE rev.review_id = $1
    `, [reviewId]);

    if (ownerCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (ownerCheck.rows[0].owner_id !== requesterId) {
      return res.status(403).json({ error: 'Only the resume owner can rate this feedback' });
    }

    await pool.query(
      'UPDATE reviews SET feedback_rating = $1 WHERE review_id = $2',
      [rating, reviewId]
    );

    // Fetch the reviewer so we can trigger a reputation recalc if at a multiple of 10
    const reviewerResult = await pool.query(
      'SELECT reviewer_id FROM reviews WHERE review_id = $1',
      [reviewId]
    );
    const reviewerId = reviewerResult.rows[0].reviewer_id;

    const countResult = await pool.query(
      'SELECT COUNT(*) AS total FROM reviews WHERE reviewer_id = $1',
      [reviewerId]
    );
    const total = parseInt(countResult.rows[0].total);

    if (total % 10 === 0) {
      await recalculateReputation(reviewerId);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('PATCH /api/reviews/:reviewId/rating error:', err);
    res.status(500).json({ error: 'Failed to submit rating' });
  }
});

module.exports = router;
