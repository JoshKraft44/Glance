const express = require('express');
const requireAuth = require('../middleware/auth');
const resumeGroupsService = require('../services/resumeGroups');

const router = express.Router();

function parseResumeGroupBody(body) {
  const resumeTitle = body?.resumeTitle?.trim();
  const jobTitle = body?.jobTitle?.trim();

  if (!resumeTitle || !jobTitle) {
    return null;
  }

  return { resumeTitle, jobTitle };
}

router.use(requireAuth);

router.post('/', async (req, res, next) => {
  try {
    const groupInput = parseResumeGroupBody(req.body);

    if (!groupInput) {
      return res.status(400).json({
        error: 'resumeTitle and jobTitle are required'
      });
    }

    const group = await resumeGroupsService.createResumeGroup(
      req.user.user_id,
      groupInput.resumeTitle,
      groupInput.jobTitle
    );
    return res.status(201).json(group);
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const groups = await resumeGroupsService.getResumeGroupsByOwner(req.user.user_id);
    return res.json({ groups });
  } catch (err) {
    return next(err);
  }
});

router.get('/:groupId', async (req, res, next) => {
  try {
    const group = await resumeGroupsService.getOwnedResumeGroupWithResumes(
      req.params.groupId,
      req.user.user_id
    );

    if (!group) {
      return res.status(404).json({
        error: 'Resume group not found'
      });
    }

    return res.json(group);
  } catch (err) {
    return next(err);
  }
});

router.put('/:groupId', async (req, res, next) => {
  try {
    const groupInput = parseResumeGroupBody(req.body);

    if (!groupInput) {
      return res.status(400).json({
        error: 'resumeTitle and jobTitle are required'
      });
    }

    const group = await resumeGroupsService.updateResumeGroup(
      req.params.groupId,
      req.user.user_id,
      groupInput.resumeTitle,
      groupInput.jobTitle
    );

    if (!group) {
      return res.status(404).json({
        error: 'Resume group not found'
      });
    }

    return res.json(group);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:groupId', async (req, res, next) => {
  try {
    const deleted = await resumeGroupsService.deleteResumeGroup(
      req.params.groupId,
      req.user.user_id
    );

    if (!deleted) {
      return res.status(404).json({
        error: 'Resume group not found'
      });
    }

    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
