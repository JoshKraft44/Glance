const express = require('express');
const requireAuth = require('../middleware/auth');
const resumeGroupsService = require('../services/resumeGroups');

const router = express.Router();

function parseJobTitle(body) {
  const jobTitle = body?.jobTitle?.trim();

  if (!jobTitle) {
    return null;
  }

  return jobTitle;
}

router.use(requireAuth);

router.post('/', async (req, res, next) => {
  try {
    const jobTitle = parseJobTitle(req.body);

    if (!jobTitle) {
      return res.status(400).json({
        error: 'jobTitle is required'
      });
    }

    const group = await resumeGroupsService.createResumeGroup(req.user.user_id, jobTitle);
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
    const jobTitle = parseJobTitle(req.body);

    if (!jobTitle) {
      return res.status(400).json({
        error: 'jobTitle is required'
      });
    }

    const group = await resumeGroupsService.updateResumeGroup(
      req.params.groupId,
      req.user.user_id,
      jobTitle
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
