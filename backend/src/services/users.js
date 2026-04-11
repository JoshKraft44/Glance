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

async function getCurrentStreak(userId) {
    const result = await pool.query(
        `SELECT DISTINCT DATE(created_at)::text AS review_date
         FROM reviews
         WHERE reviewer_id = $1
         ORDER BY review_date DESC`,
        [userId]
    );

    const dateSet = new Set(result.rows.map(r => r.review_date));
    let streak = 0;
    const checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);

    // Allow streak to start from yesterday if no review today yet
    const todayStr = checkDate.toISOString().slice(0, 10);
    if (!dateSet.has(todayStr)) {
        checkDate.setDate(checkDate.getDate() - 1);
    }

    while (true) {
        const dateStr = checkDate.toISOString().slice(0, 10);
        if (!dateSet.has(dateStr)) break;
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
    }

    return streak;
}

async function getUserStats(userId) {
    const [result, streak] = await Promise.all([
        pool.query(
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

                (SELECT CASE WHEN COUNT(*) > 0
                         THEN ROUND(COUNT(CASE WHEN verdict = 'pass' THEN 1 END) * 100.0 / COUNT(*), 1)
                         ELSE NULL
                        END
                 FROM reviews
                 WHERE reviewer_id = $1) AS avg_pass_rate,

                (SELECT ROUND(AVG(review_duration), 1)
                 FROM reviews
                 WHERE reviewer_id = $1) AS avg_review_time,

                (SELECT COUNT(*)
                 FROM reviews
                 WHERE reviewer_id = $1
                   AND created_at >= NOW() - INTERVAL '7 days') AS reviews_this_week,

                (SELECT COUNT(*)
                 FROM reviews
                 WHERE reviewer_id = $1
                   AND created_at >= CURRENT_DATE) AS reviews_today,

                (SELECT COUNT(*)
                 FROM reviews
                 WHERE reviewer_id = $1
                   AND feedback_rating = 'up') AS helpful_votes,

                (SELECT COUNT(DISTINCT rg.owner_id)
                 FROM reviews rv
                 JOIN resumes res ON res.resume_id = rv.resume_id
                 JOIN resume_groups rg ON rg.group_id = res.group_id
                 WHERE rv.reviewer_id = $1) AS people_helped,

                (SELECT CASE WHEN COUNT(*) > 0
                         THEN ROUND(COUNT(CASE WHEN feedback_rating = 'up' THEN 1 END) * 100.0 / COUNT(*), 1)
                         ELSE 0
                        END
                 FROM reviews
                 WHERE reviewer_id = $1
                   AND feedback_rating IS NOT NULL) AS feedback_quality`,
            [userId]
        ),
        getCurrentStreak(userId)
    ]);

    const row = result.rows[0];
    const reputation = parseInt(row.reputation) || 0;

    return {
        reviewsGiven:      parseInt(row.reviews_given),
        resumesUploaded:   parseInt(row.resumes_uploaded),
        awardsEarned:      parseInt(row.awards_earned),
        reputation,
        reputationTitle:   getReputationTitle(reputation),
        avgPassRate:       row.avg_pass_rate !== null ? parseFloat(row.avg_pass_rate) : null,
        avgReviewTime:     row.avg_review_time !== null ? parseFloat(row.avg_review_time) : 0,
        reviewsThisWeek:   parseInt(row.reviews_this_week) || 0,
        reviewsToday:      parseInt(row.reviews_today) || 0,
        helpfulVotes:      parseInt(row.helpful_votes) || 0,
        peopleHelped:      parseInt(row.people_helped) || 0,
        feedbackQuality:   row.feedback_quality !== null ? parseFloat(row.feedback_quality) : 0,
        currentStreak:     streak
    };
}

async function getRecentActivity(userId, limit = 20) {
    const result = await pool.query(
        `SELECT
            g.job_title,
            r.verdict,
            r.created_at
         FROM reviews r
         JOIN resumes res ON res.resume_id = r.resume_id
         JOIN resume_groups g ON g.group_id = res.group_id
         WHERE r.reviewer_id = $1
         ORDER BY r.created_at DESC
         LIMIT $2`,
        [userId, limit]
    );

    return result.rows.map(row => ({
        title: row.job_title,
        date: row.created_at,
        verdict: row.verdict === 'pass' ? 'Keep' : 'Trash'
    }));
}

async function updateProfile(userId, { displayName, currentRole, country }) {
    const result = await pool.query(
        `UPDATE users
         SET display_name = COALESCE($2, display_name),
             role_title   = COALESCE($3, role_title),
             country      = COALESCE($4, country)
         WHERE user_id = $1
         RETURNING user_id, email, user_type, reputation, display_name, role_title, country, created_at`,
        [userId, displayName || null, currentRole || null, country || null]
    );
    return result.rows[0] || null;
}

module.exports = {
    getUserById,
    getPublicUserById,
    getUserAwards,
    getUserStats,
    getReputationTitle,
    getRecentActivity,
    updateProfile
};