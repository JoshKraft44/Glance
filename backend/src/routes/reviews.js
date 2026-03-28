const express = require('express');
const requireAuth = require('../middleware/auth');
const reviewsService = require('../services/reviews');

const router = express.Router();

function parseReviewBody(body) {
  const verdict = body?.verdict;
  const feedback = body?.feedback?.trim() || null;
  const reviewDuration = body?.reviewDuration;

  if (!['pass', 'fail'].includes(verdict)) {
    return { error: 'verdict must be pass or fail' };
  }

  if (!Number.isInteger(reviewDuration) || reviewDuration < 0) {
    return { error: 'reviewDuration must be a non-negative integer' };
  }

  return {
    verdict,
    feedback,
    reviewDuration
  };
}

router.get('/reviews/queue', requireAuth, async (req, res, next) => {
  try {
    const resume = await reviewsService.getNextResumeForReview(req.user.user_id);

    if (!resume) {
      return res.status(404).json({
        error: 'No reviewable resumes found'
      });
    }

    return res.json(resume);
  } catch (err) {
    return next(err);
  }
});

router.post('/resumes/:resumeId/reviews', requireAuth, async (req, res, next) => {
  try {
    const parsed = parseReviewBody(req.body);

    if (parsed.error) {
      return res.status(400).json({
        error: parsed.error
      });
    }

    const result = await reviewsService.createReview(
      req.user.user_id,
      req.params.resumeId,
      parsed.verdict,
      parsed.feedback,
      parsed.reviewDuration
    );

    if (result.error === 'not_found') {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    if (result.error === 'self_review_not_allowed') {
      return res.status(403).json({
        error: 'Users cannot review their own resumes'
      });
    }

    if (result.error === 'already_reviewed') {
      return res.status(409).json({
        error: 'User has already reviewed this resume'
      });
    }

    return res.status(201).json(result.review);
  } catch (err) {
    return next(err);
  }
});

router.get('/resumes/:resumeId/reviews', requireAuth, async (req, res, next) => {
  try {
    const reviews = await reviewsService.getReviewsForOwnedResume(
      req.params.resumeId,
      req.user.user_id
    );

    if (!reviews) {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    return res.json({ reviews });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
