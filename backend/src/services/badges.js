const pool = require('../../db/db');

// Badge type categories
const BADGE_TYPES = {
  SCREENER: 'screener',
  APPLICANT: 'applicant',
  PASS_RATE: 'pass_rate',
  RECRUITER: 'recruiter',
  HIDDEN: 'hidden'
};

// All badge definitions — name must be unique per user
const BADGES = {
  // Screener milestones
  FIRST_GLANCE:       { name: 'First Glance',       type: BADGE_TYPES.SCREENER,   threshold: 1    },
  QUICK_STUDY:        { name: 'Quick Study',         type: BADGE_TYPES.SCREENER,   threshold: 10   },
  SHARP_EYE:          { name: 'Sharp Eye',           type: BADGE_TYPES.SCREENER,   threshold: 50   },
  SEASONED_SCREENER:  { name: 'Seasoned Screener',   type: BADGE_TYPES.SCREENER,   threshold: 100  },
  TALENT_SCOUT:       { name: 'Talent Scout',        type: BADGE_TYPES.SCREENER,   threshold: 500  },
  EXECUTIVE_SCREENER: { name: 'Executive Screener',  type: BADGE_TYPES.SCREENER,   threshold: 1000 },

  // Applicant milestones
  FIRST_DRAFT:        { name: 'First Draft',         type: BADGE_TYPES.APPLICANT  },
  REVISER:            { name: 'Reviser',             type: BADGE_TYPES.APPLICANT  },
  IN_THE_RUNNING:     { name: 'In the Running',      type: BADGE_TYPES.APPLICANT  },
  SERIAL_REVISER:     { name: 'Serial Reviser',      type: BADGE_TYPES.APPLICANT  },
  PORTFOLIO_BUILDER:  { name: 'Portfolio Builder',   type: BADGE_TYPES.APPLICANT  },
  ALWAYS_IMPROVING:   { name: 'Always Improving',    type: BADGE_TYPES.APPLICANT  },

  // Pass rate achievements
  FIRST_PASS:         { name: 'First Pass',          type: BADGE_TYPES.PASS_RATE  },
  TURNING_HEADS:      { name: 'Turning Heads',       type: BADGE_TYPES.PASS_RATE  },
  HIRED_ENERGY:       { name: 'Hired Energy',        type: BADGE_TYPES.PASS_RATE  },
  FLAWLESS:           { name: 'Flawless',            type: BADGE_TYPES.PASS_RATE  },

  // Recruiter badges
  VERIFIED_PRO:       { name: 'Verified Pro',        type: BADGE_TYPES.RECRUITER  },
  INDUSTRY_STANDARD:  { name: 'Industry Standard',   type: BADGE_TYPES.RECRUITER  },

  // Hidden badges
  RUTHLESS:           { name: 'Ruthless',            type: BADGE_TYPES.HIDDEN     },
  SOFT_TOUCH:         { name: 'Soft Touch',          type: BADGE_TYPES.HIDDEN     },
  FIRST_BLOOD:        { name: 'First Blood',         type: BADGE_TYPES.HIDDEN     },
};

// Grants a badge if the user doesn't already have it
// Returns the new award or null if already owned
async function grantBadge(userId, badgeKey, db = pool) {
  const badge = BADGES[badgeKey];

  if (!badge) {
    throw new Error(`Unknown badge key: ${badgeKey}`);
  }

  const existing = await db.query(
    `SELECT award_id FROM awards WHERE user_id = $1 AND award_name = $2`,
    [userId, badge.name]
  );

  if (existing.rows.length > 0) {
    return null;
  }

  const result = await db.query(
    `INSERT INTO awards (user_id, award_name, award_type)
    VALUES ($1, $2, $3)
    RETURNING award_id, user_id, award_name, award_type, awarded_at`,
    [userId, badge.name, badge.type]
  );

  return result.rows[0];
}

// Check and grant all screener milestone badges based on review count
async function checkScreenerBadges(userId, reviewCount, db = pool) {
  const earned = [];
  const milestones = [
    'FIRST_GLANCE', 'QUICK_STUDY', 'SHARP_EYE',
    'SEASONED_SCREENER', 'TALENT_SCOUT', 'EXECUTIVE_SCREENER'
  ];

  for (const key of milestones) {
    if (reviewCount >= BADGES[key].threshold) {
      const award = await grantBadge(userId, key, db);
      if (award) earned.push(award);
    }
  }

  return earned;
}

// Check and grant pass rate badges for a resume
async function checkPassRateBadges(resumeId, ownerId, db = pool) {
  const result = await db.query(
    `SELECT
      COUNT(*) AS review_count,
      ROUND(AVG(CASE WHEN verdict = 'pass' THEN 100.0 ELSE 0.0 END), 1) AS pass_rate
    FROM reviews
    WHERE resume_id = $1`,
    [resumeId]
  );

  const { review_count, pass_rate } = result.rows[0];
  const count = parseInt(review_count);
  const rate = parseFloat(pass_rate);
  const earned = [];

  if (count >= 10 && rate > 50)  { const a = await grantBadge(ownerId, 'FIRST_PASS', db);    if (a) earned.push(a); }
  if (count >= 15 && rate > 75)  { const a = await grantBadge(ownerId, 'TURNING_HEADS', db);  if (a) earned.push(a); }
  if (count >= 20 && rate > 90)  { const a = await grantBadge(ownerId, 'HIRED_ENERGY', db);   if (a) earned.push(a); }
  if (count >= 20 && rate === 100) { const a = await grantBadge(ownerId, 'FLAWLESS', db);     if (a) earned.push(a); }

  return earned;
}

// Check and grant hidden streak badges (ruthless/soft touch)
async function checkStreakBadges(userId, verdict, db = pool) {
  const result = await db.query(
    `SELECT verdict FROM reviews
    WHERE reviewer_id = $1
    ORDER BY created_at DESC
    LIMIT 10`,
    [userId]
  );

  const recent = result.rows.map(r => r.verdict);
  if (recent.length < 10) return [];

  const earned = [];
  const allTrash = recent.every(v => v === 'fail');
  const allKeep  = recent.every(v => v === 'pass');

  if (allTrash) { const a = await grantBadge(userId, 'RUTHLESS',   db); if (a) earned.push(a); }
  if (allKeep)  { const a = await grantBadge(userId, 'SOFT_TOUCH', db); if (a) earned.push(a); }

  return earned;
}

// Award First Blood — first reviewer of a brand new resume
async function checkFirstBlood(userId, resumeId, db = pool) {
  const result = await db.query(
    `SELECT COUNT(*) AS prior_reviews
    FROM reviews
    WHERE resume_id = $1 AND reviewer_id != $2`,
    [resumeId, userId]
  );

  if (parseInt(result.rows[0].prior_reviews) === 0) {
    return await grantBadge(userId, 'FIRST_BLOOD', db);
  }

  return null;
}

module.exports = {
  BADGES,
  BADGE_TYPES,
  grantBadge,
  checkScreenerBadges,
  checkPassRateBadges,
  checkStreakBadges,
  checkFirstBlood
};
