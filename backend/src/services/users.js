const pool = require('../../db/db');

// returns full row 
// used interally - DO NOT CALL BY FRONT END
async function getUserById(userId) {
    const result = await pool.query(
        `SELECT user_id, email, google_id, user_type, reputation, created_at
        FROM users
        WHERE user_id = $1`,
        [userId]
    );
    return result.rows[0] || null;
}

// Safe version
async function getPublicUserById(userId) {
    const user = await getUserById(userId);

    if (!user) {
        return null;
    }

    return {
        user_id: user.user_id,
        user_type: user.user_type,
        reputation: user.reputation,
        created_at: user.created_at
    };
}

// explicit award return
async function getUserAwards(userId) {
    const result = await pool.query(
        `SELECT award_id, award_name, award_type, awarded_at
        FROM awards
        WHERE user_id = $1
        ORDER BY awarded_at DESC`,
        [userId]
    );
    return result.rows;
}

module.exports = {
    getUserById,
    getPublicUserById,
    getUserAwards
};