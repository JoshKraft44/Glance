const express = require('express');
const usersService = require('../services/users');

const router = express.Router();

router.get('/:userId', async (req, res, next) => {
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

router.get('/:userId/awards', async (req, res, next) => {
    try {
        const awards = await usersService.getUserAwards(req.params.userId);
        return res.json({awards});
    } catch (err) {
        return next(err);
    }
});

module.exports = router;