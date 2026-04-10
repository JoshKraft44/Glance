const express = require('express');
const requireAuth = require('../middleware/auth');
const resumesService = require('../services/resumes');
const resumeGroupsService = require('../services/resumeGroups');
const { checkApplicantBadges } = require('../services/badges');

const router = express.Router();

function parseFileUrl(body) {
  const fileUrl = body?.fileUrl?.trim();

  if (!fileUrl) {
    return null;
  }

  return fileUrl;
}

router.post('/resume-groups/:groupId/resumes', requireAuth, async (req, res, next) => {
  try {
    const fileUrl = parseFileUrl(req.body);

    if (!fileUrl) {
      return res.status(400).json({
        error: 'fileUrl is required'
      });
    }

    const resume = await resumesService.createResume(
      req.params.groupId,
      req.user.user_id,
      fileUrl
    );

    if (!resume) {
      return res.status(404).json({
        error: 'Resume group not found'
      });
    }

    if (resume.error === 'version_limit_reached') {
      return res.status(409).json({
        error: 'Version limit reached. You can have a maximum of 5 versions per resume.'
      });
    }

    const newBadges = await checkApplicantBadges(
      req.user.user_id,
      resume.group_id,
      resume.version
    ).catch(() => []);

    return res.status(201).json({ ...resume, newBadges });
  } catch (err) {
    return next(err);
  }
});

router.get('/resume-groups/:groupId/resumes', requireAuth, async (req, res, next) => {
  try {
    const group = await resumeGroupsService.getOwnedResumeGroup(
      req.params.groupId,
      req.user.user_id
    );

    if (!group) {
      return res.status(404).json({
        error: 'Resume group not found'
      });
    }

    const resumes = await resumesService.getResumesByOwnedGroup(
      req.params.groupId,
      req.user.user_id
    );

    return res.json({ resumes });
  } catch (err) {
    return next(err);
  }
});

router.get('/resumes/:resumeId', requireAuth, async (req, res, next) => {
  try {
    const resume = await resumesService.getResumeById(req.params.resumeId);

    if (!resume) {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    return res.json(resume);
  } catch (err) {
    return next(err);
  }
});

router.get('/resumes/:resumeId/file', requireAuth, async (req, res, next) => {
  try {
    const resume = await resumesService.getOwnedResumeById(
      req.params.resumeId,
      req.user.user_id
    );

    if (!resume) {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    return res.json({
      fileUrl: resume.file_url
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/resumes/:resumeId', requireAuth, async (req, res, next) => {
  try {
    const deleted = await resumesService.deleteOwnedResume(
      req.params.resumeId,
      req.user.user_id
    );

    if (!deleted) {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
