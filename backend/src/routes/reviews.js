const express = require('express');
const requireAuth = require('../middleware/auth');
const reviewsService = require('../services/reviews');

const router = express.Router();

function parseReviewBody(body) {
  const verdict = reviewsService.normalizeVerdict(body?.verdict);
  const feedback = body?.feedback?.trim() || null;
  const reviewDuration = body?.reviewDuration;

  if (!verdict) {
    return { error: 'verdict must be pass/fail or keep/trash' };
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

function sendCreateReviewError(res, result) {
  if (result.error === 'invalid_verdict') {
    return res.status(400).json({
      error: 'verdict must be pass/fail or keep/trash'
    });
  }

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

  return res.status(500).json({
    error: 'Failed to submit review'
  });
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

router.get('/reviews/next', requireAuth, async (req, res, next) => {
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

router.post('/reviews', requireAuth, async (req, res, next) => {
  try {
    const parsed = parseReviewBody(req.body);

    if (parsed.error) {
      return res.status(400).json({
        error: parsed.error
      });
    }

    if (!req.body?.resumeId) {
      return res.status(400).json({
        error: 'resumeId is required'
      });
    }

    const result = await reviewsService.createReview(
      req.user.user_id,
      req.body.resumeId,
      parsed.verdict,
      parsed.feedback,
      parsed.reviewDuration
    );

    if (result.error) {
      return sendCreateReviewError(res, result);
    }

    return res.status(201).json({
      reviewId: result.reviewId,
      aggregatedScore: result.aggregatedScore,
      updatedReputation: result.updatedReputation,
      review: result.review
    });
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

    if (result.error) {
      return sendCreateReviewError(res, result);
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

router.patch('/reviews/:reviewId/rating', requireAuth, async (req, res, next) => {
  try {
    const rating = req.body?.rating;

    if (!['up', 'neutral', 'down'].includes(rating)) {
      return res.status(400).json({
        error: "rating must be 'up', 'neutral', or 'down'"
      });
    }

    const result = await reviewsService.rateReviewFeedback(
      req.user.user_id,
      req.params.reviewId,
      rating
    );

    if (result.error === 'not_found') {
      return res.status(404).json({
        error: 'Review not found'
      });
    }

    if (result.error === 'forbidden') {
      return res.status(403).json({
        error: 'Only the resume owner can rate this feedback'
      });
    }

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
