const express = require('express');
const requireAuth = require('../middleware/auth');
const resumeGroupsService = require('../services/resumeGroups');

const router = express.Router();

const VALID_INDUSTRIES = [
  'Technology', 'Finance', 'Healthcare', 'Marketing', 'Engineering',
  'Sales', 'Legal', 'Education', 'Design', 'Operations', 'Consulting', 'Other'
];

function parseResumeGroupBody(body) {
  const resumeTitle = body?.resumeTitle?.trim();
  const jobTitle = body?.jobTitle?.trim();

  if (!resumeTitle || !jobTitle) {
    return null;
  }

  const industryRaw = body?.industry?.trim() || null;
  const industry = industryRaw && VALID_INDUSTRIES.includes(industryRaw) ? industryRaw : null;

  return { resumeTitle, jobTitle, industry };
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

    const groupCount = await resumeGroupsService.countResumeGroupsByOwner(req.user.user_id);
    if (groupCount >= 5) {
      return res.status(409).json({
        error: 'Resume limit reached. You can have a maximum of 5 resumes.'
      });
    }

    const group = await resumeGroupsService.createResumeGroup(
      req.user.user_id,
      groupInput.resumeTitle,
      groupInput.jobTitle,
      groupInput.industry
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
      groupInput.jobTitle,
      groupInput.industry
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
