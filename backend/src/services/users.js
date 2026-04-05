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

function getReputationTitle(reputation) {
    if (reputation >= 2000) return 'Master Screener';
    if (reputation >= 1000) return 'Senior Screener';
    if (reputation >= 600)  return 'Industry Insight';
    if (reputation >= 300)  return 'Well Respected';
    if (reputation >= 100)  return 'Trusted Voice';
    return 'Newcomer';
}

async function getUserStats(userId) {
    const result = await pool.query(
        `SELECT
            (SELECT COUNT(*)
             FROM reviews
             WHERE reviewer_id = $1) AS reviews_given,

            (SELECT COUNT(*)
             FROM resumes r
             JOIN resume_groups g ON g.group_id = r.group_id
             WHERE g.owner_id = $1) AS resumes_uploaded,

            (SELECT COUNT(*)
             FROM awards
             WHERE user_id = $1) AS awards_earned,

            (SELECT reputation
             FROM users
             WHERE user_id = $1) AS reputation,

            (SELECT ROUND(AVG(r.aggregated_score), 1)
             FROM resumes r
             JOIN resume_groups g ON g.group_id = r.group_id
             WHERE g.owner_id = $1) AS avg_pass_rate`,
        [userId]
    );

    const row = result.rows[0];

    const reputation = parseInt(row.reputation) || 0;

    return {
        reviewsGiven:      parseInt(row.reviews_given),
        resumesUploaded:   parseInt(row.resumes_uploaded),
        awardsEarned:      parseInt(row.awards_earned),
        reputation,
        reputationTitle:   getReputationTitle(reputation),
        avgPassRate:       row.avg_pass_rate !== null ? parseFloat(row.avg_pass_rate) : null
    };
}

module.exports = {
    getUserById,
    getPublicUserById,
    getUserAwards,
    getUserStats,
    getReputationTitle
};