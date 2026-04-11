const express = require('express');
const requireAuth = require('../middleware/auth');
const requireAdmin = require('../middleware/admin');
const recruiterService = require('../services/recruiter');

const router = express.Router();

// Any authenticated user can submit a verification request
router.post('/recruiter/verify', requireAuth, async (req, res, next) => {
  try {
    const { linkedinUrl, company, jobTitle } = req.body;

    if (!company || !jobTitle) {
      return res.status(400).json({ error: 'company and jobTitle are required' });
    }

    if (req.user.user_type === 'recruiter') {
      return res.status(409).json({ error: 'User is already a recruiter' });
    }

    const verification = await recruiterService.submitVerification(req.user.user_id, {
      linkedinUrl,
      company,
      jobTitle
    });

    return res.status(201).json(verification);
  } catch (err) {
    return next(err);
  }
});

// Get own verification status
router.get('/recruiter/verify', requireAuth, async (req, res, next) => {
  try {
    const verification = await recruiterService.getVerification(req.user.user_id);

    if (!verification) {
      return res.status(404).json({ error: 'No verification request found' });
    }

    return res.json(verification);
  } catch (err) {
    return next(err);
  }
});

// Admin: list all verification requests
router.get('/admin/recruiter/verifications', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.query;
    const verifications = await recruiterService.listVerifications({ status });
    return res.json(verifications);
  } catch (err) {
    return next(err);
  }
});

// Admin: approve or deny a verification request
router.put('/admin/recruiter/verifications/:verificationId', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!['approved', 'denied'].includes(status)) {
      return res.status(400).json({ error: 'status must be approved or denied' });
    }

    const verification = await recruiterService.updateVerificationStatus(
      req.params.verificationId,
      status
    );

    if (!verification) {
      return res.status(404).json({ error: 'Verification request not found' });
    }

    if (status === 'approved') {
      const adminService = require('../services/admin');
      await adminService.updateUserRole(verification.user_id, 'recruiter');
      const { grantBadge } = require('../services/badges');
      grantBadge(verification.user_id, 'VERIFIED_PRO').catch((err) => {
        console.error('Verified Pro badge grant failed:', err);
      });
    }

    return res.json(verification);
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: view aggregate trends
router.get('/recruiter/trends', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const trends = await recruiterService.getAggregatedTrends();
    return res.json(trends);
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: browse top resumes
router.get('/recruiter/browse', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const { industry, jobTitle, minScore, sort, limit, offset } = req.query;
    const resumes = await recruiterService.browseResumes({
      industry: industry || null,
      jobTitle: jobTitle || null,
      minScore: minScore != null && minScore !== '' ? minScore : null,
      sort: sort || 'score',
      limit,
      offset,
      excludeUserId: req.user.user_id
    });

    return res.json({ resumes });
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: get shortlist
router.get('/recruiter/shortlist', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const items = await recruiterService.getShortlist(req.user.user_id);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: add to shortlist
router.post('/recruiter/shortlist', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const { resumeId, notes } = req.body;
    if (!resumeId) return res.status(400).json({ error: 'resumeId is required' });

    const item = await recruiterService.addToShortlist(req.user.user_id, resumeId, notes);
    return res.status(201).json(item);
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: update shortlist notes
router.put('/recruiter/shortlist/:resumeId', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const item = await recruiterService.updateShortlistNotes(
      req.user.user_id,
      req.params.resumeId,
      req.body.notes
    );

    if (!item) return res.status(404).json({ error: 'Shortlist item not found' });
    return res.json(item);
  } catch (err) {
    return next(err);
  }
});

// Recruiter only: remove from shortlist
router.delete('/recruiter/shortlist/:resumeId', requireAuth, async (req, res, next) => {
  try {
    if (req.user.user_type !== 'recruiter' && req.user.user_type !== 'admin') {
      return res.status(403).json({ error: 'Recruiter access required' });
    }

    const deleted = await recruiterService.removeFromShortlist(req.user.user_id, req.params.resumeId);
    if (!deleted) return res.status(404).json({ error: 'Shortlist item not found' });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
