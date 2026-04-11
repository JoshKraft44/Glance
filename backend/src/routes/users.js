const express = require('express');
const requireAuth = require('../middleware/auth');
const usersService = require('../services/users');

const router = express.Router();

router.patch('/me', requireAuth, async (req, res, next) => {
    try {
        const { displayName, currentRole, country } = req.body;
        const updated = await usersService.updateProfile(req.user.user_id, { displayName, currentRole, country });
        return res.json(updated);
    } catch (err) {
        return next(err);
    }
});

router.get('/me/stats', requireAuth, async (req, res, next) => {
    try {
        const stats = await usersService.getUserStats(req.user.user_id);
        return res.json(stats);
    } catch (err) {
        return next(err);
    }
});

router.get('/me/activity', requireAuth, async (req, res, next) => {
    try {
        const activity = await usersService.getRecentActivity(req.user.user_id);
        return res.json({ activity });
    } catch (err) {
        return next(err);
    }
});

router.get('/me/awards', requireAuth, async (req, res, next) => {
    try {
        const awards = await usersService.getUserAwards(req.user.user_id);
        return res.json({ awards });
    } catch (err) {
        return next(err);
    }
});

router.get('/:userId', requireAuth, async (req, res, next) => {
    try {
        const user = await usersService.getPublicUserById(req.params.userId);

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        return res.json(user);
    } catch (err) {
        return next(err);
    }
});

router.get('/:userId/awards', requireAuth, async (req, res, next) => {
    try {
        const awards = await usersService.getUserAwards(req.params.userId);
        return res.json({awards});
    } catch (err) {
        return next(err);
    }
});

module.exports = router;