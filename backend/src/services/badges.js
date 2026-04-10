const pool = require('../../db/db');

// Badge type categories
const BADGE_TYPES = {
  SCREENER: 'screener',
  APPLICANT: 'applicant',
  PASS_RATE: 'pass_rate',
  STREAK: 'streak',
  QUALITY: 'quality',
  RECRUITER: 'recruiter',
  HIDDEN: 'hidden'
};

// All badge definitions — name must be unique per user
const BADGES = {
  // Screener milestones
  FIRST_GLANCE:       { name: 'First Glance',       type: BADGE_TYPES.SCREENER,   threshold: 1,    description: 'Awarded on completion of your very first review. A sign the review loop is working.' },
  QUICK_STUDY:        { name: 'Quick Study',         type: BADGE_TYPES.SCREENER,   threshold: 10,   description: 'Reviewed 10 resumes. You\'re forming opinions — the system is starting to learn your behaviour.' },
  SHARP_EYE:          { name: 'Sharp Eye',           type: BADGE_TYPES.SCREENER,   threshold: 50,   description: 'A meaningful commitment. You\'ve seen enough variety that your feedback carries real signal.' },
  SEASONED_SCREENER:  { name: 'Seasoned Screener',   type: BADGE_TYPES.SCREENER,   threshold: 100,  description: '100 resumes reviewed. You\'ve developed consistent screening patterns — a strong trust signal.' },
  TALENT_SCOUT:       { name: 'Talent Scout',        type: BADGE_TYPES.SCREENER,   threshold: 500,  description: '500 resumes reviewed. A power user — prioritised in the matching queue.' },
  EXECUTIVE_SCREENER: { name: 'Executive Screener',  type: BADGE_TYPES.SCREENER,   threshold: 1000, description: '1,000 resumes reviewed. A platform pillar. Your feedback carries the highest non-recruiter weight.' },

  // Applicant milestones
  FIRST_DRAFT:        { name: 'First Draft',         type: BADGE_TYPES.APPLICANT,  description: 'Awarded on your first resume upload. The review loop is open — start collecting feedback.' },
  REVISER:            { name: 'Reviser',             type: BADGE_TYPES.APPLICANT,  description: 'You\'ve uploaded 3 versions of the same resume. Iteration is the point of Glance.' },
  IN_THE_RUNNING:     { name: 'In the Running',      type: BADGE_TYPES.APPLICANT,  description: '5 total resumes uploaded. You\'re testing multiple resumes across different roles.' },
  SERIAL_REVISER:     { name: 'Serial Reviser',      type: BADGE_TYPES.APPLICANT,  description: '10 versions of a single resume. An exceptional commitment to improvement.' },
  PORTFOLIO_BUILDER:  { name: 'Portfolio Builder',   type: BADGE_TYPES.APPLICANT,  description: '10 total resumes uploaded. You\'re targeting multiple industries with a broad portfolio.' },
  ALWAYS_IMPROVING:   { name: 'Always Improving',    type: BADGE_TYPES.APPLICANT,  description: 'A revised resume achieved a higher pass rate than its predecessor. The feedback loop is working.' },

  // Pass rate achievements
  FIRST_PASS:         { name: 'First Pass',          type: BADGE_TYPES.PASS_RATE,  description: 'More than half of screeners kept this resume with 10+ reviews. A solid baseline result.' },
  TURNING_HEADS:      { name: 'Turning Heads',       type: BADGE_TYPES.PASS_RATE,  description: '75%+ keep rate with 15+ reviews. Three quarters of screeners were impressed.' },
  HIRED_ENERGY:       { name: 'Hired Energy',        type: BADGE_TYPES.PASS_RATE,  description: '90%+ keep rate with 20+ reviews. Near-exceptional performance — only 1 in 10 would trash this.' },
  FLAWLESS:           { name: 'Flawless',            type: BADGE_TYPES.PASS_RATE,  description: '100% keep rate with 20+ reviews. A perfect score. Extremely rare.' },

  // Recruiter badges
  VERIFIED_PRO:       { name: 'Verified Pro',        type: BADGE_TYPES.RECRUITER,  description: 'Recruiter role confirmed. Unlocks higher reputation weighting and access to aggregate dashboards.' },
  INDUSTRY_STANDARD:  { name: 'Industry Standard',   type: BADGE_TYPES.RECRUITER,  description: '200+ reviews as a verified recruiter. Your feedback carries the highest available weight in aggregate scoring.' },

  // Streak/consistency badges
  ON_A_ROLL:          { name: 'On a Roll',           type: BADGE_TYPES.STREAK,     description: '7 consecutive days of reviews. The review habit is forming.' },
  RELIABLE:           { name: 'Reliable',            type: BADGE_TYPES.STREAK,     description: '30 active review days in a single month. Consistent, regular participation.' },
  VETERAN:            { name: 'Veteran',             type: BADGE_TYPES.STREAK,     description: 'Active on Glance for 6 months. A long-term contributor to the platform.' },
  LIFER:              { name: 'Lifer',               type: BADGE_TYPES.STREAK,     description: 'Active on Glance for 12 months. You\'ve lived through the platform\'s evolution.' },

  // Feedback quality badges
  CONSTRUCTIVE:       { name: 'Constructive',        type: BADGE_TYPES.QUALITY,    description: '10 feedback upvotes from applicants. You\'re writing something worth reading.' },
  MENTOR:             { name: 'Mentor',              type: BADGE_TYPES.QUALITY,    description: '50 upvoted feedback instances. You\'re effectively acting as a coach to applicants.' },
  THE_ORACLE:         { name: 'The Oracle',          type: BADGE_TYPES.QUALITY,    description: 'Your verdicts consistently align with verified recruiter consensus. The strongest quality signal in the system.' },

  // Hidden badges
  RUTHLESS:           { name: 'Ruthless',            type: BADGE_TYPES.HIDDEN,     description: 'Trashed 10 resumes in a row. You have high standards.' },
  SOFT_TOUCH:         { name: 'Soft Touch',          type: BADGE_TYPES.HIDDEN,     description: 'Kept 10 resumes in a row. You see the best in every candidate.' },
  FIRST_BLOOD:        { name: 'First Blood',         type: BADGE_TYPES.HIDDEN,     description: 'First reviewer of a brand new resume. You picked up a fresh one before anyone else.' },
  DECISIVE:           { name: 'Decisive',            type: BADGE_TYPES.HIDDEN,     description: 'Average decision time under 3 seconds with 20+ reviews. You don\'t hesitate.' },
  NIGHT_OWL:          { name: 'Night Owl',           type: BADGE_TYPES.HIDDEN,     description: 'Submitted a review between midnight and 5am. The hustle never sleeps.' },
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

// Check and grant applicant upload badges based on version and total resume count
// Covers: First Draft, Reviser, In the Running, Serial Reviser, Portfolio Builder
// NOTE: Always Improving is NOT here — it requires an aggregated score comparison
//       and must fire after a review updates the score (see checkAlwaysImproving below)
async function checkApplicantBadges(ownerId, groupId, version, db = pool) {
  const earned = [];

  // Count total resumes this user has uploaded across all their groups
  const totalResult = await db.query(
    `SELECT COUNT(*) AS total
     FROM resumes r
     JOIN resume_groups g ON g.group_id = r.group_id
     WHERE g.owner_id = $1`,
    [ownerId]
  );
  const totalResumes = parseInt(totalResult.rows[0].total);

  // First Draft: very first resume ever uploaded
  if (totalResumes === 1) {
    const a = await grantBadge(ownerId, 'FIRST_DRAFT', db);
    if (a) earned.push(a);
  }

  // Reviser: 3 versions of a single resume
  if (version >= 3) {
    const a = await grantBadge(ownerId, 'REVISER', db);
    if (a) earned.push(a);
  }

  // In the Running: 5 total resumes uploaded
  if (totalResumes >= 5) {
    const a = await grantBadge(ownerId, 'IN_THE_RUNNING', db);
    if (a) earned.push(a);
  }

  // Serial Reviser: 10 versions of a single resume
  if (version >= 10) {
    const a = await grantBadge(ownerId, 'SERIAL_REVISER', db);
    if (a) earned.push(a);
  }

  // Portfolio Builder: 10 total resumes uploaded
  if (totalResumes >= 10) {
    const a = await grantBadge(ownerId, 'PORTFOLIO_BUILDER', db);
    if (a) earned.push(a);
  }

  return earned;
}

// Check and grant Always Improving — fires after aggregated score updates on review submission
// Awarded when a revised version achieves a higher aggregated score than its predecessor,
// with a minimum of 10 reviews on the revised version for statistical validity
async function checkAlwaysImproving(ownerId, resumeId, db = pool) {
  const currentResult = await db.query(
    `SELECT r.group_id, r.version, r.aggregated_score,
            COUNT(rv.review_id) AS review_count
     FROM resumes r
     LEFT JOIN reviews rv ON rv.resume_id = r.resume_id
     WHERE r.resume_id = $1
     GROUP BY r.resume_id, r.group_id, r.version, r.aggregated_score`,
    [resumeId]
  );

  const current = currentResult.rows[0];
  if (!current || current.version < 2 || parseInt(current.review_count) < 10) return null;

  const prevResult = await db.query(
    `SELECT aggregated_score FROM resumes
     WHERE group_id = $1 AND version = $2`,
    [current.group_id, current.version - 1]
  );

  const prev = prevResult.rows[0];
  if (!prev) return null;

  if (parseInt(current.aggregated_score) > parseInt(prev.aggregated_score)) {
    return await grantBadge(ownerId, 'ALWAYS_IMPROVING', db);
  }

  return null;
}

// Check and grant Industry Standard badge for verified recruiters at 200+ reviews
async function checkRecruiterBadges(userId, reviewCount, db = pool) {
  if (reviewCount < 200) return [];

  const userResult = await db.query(
    `SELECT user_type FROM users WHERE user_id = $1`,
    [userId]
  );

  if (userResult.rows[0]?.user_type !== 'recruiter') return [];

  const earned = [];
  const a = await grantBadge(userId, 'INDUSTRY_STANDARD', db);
  if (a) earned.push(a);
  return earned;
}

// Check and grant streak/consistency badges based on review date history
// On a Roll: 7 consecutive days with at least one review
// Reliable: 30 distinct days in a single calendar month
// Veteran: reviews span 6+ months
// Lifer: reviews span 12+ months
async function checkConsistencyBadges(userId, db = pool) {
  const earned = [];

  // On a Roll: 7 consecutive review days using gap method
  const rollResult = await db.query(
    `WITH review_days AS (
       SELECT DISTINCT DATE(created_at) AS review_date
       FROM reviews WHERE reviewer_id = $1
     ),
     grouped AS (
       SELECT review_date - ROW_NUMBER() OVER (ORDER BY review_date)::int AS grp
       FROM review_days
     )
     SELECT COUNT(*) AS streak FROM grouped
     GROUP BY grp
     HAVING COUNT(*) >= 7
     LIMIT 1`,
    [userId]
  );
  if (rollResult.rows.length > 0) {
    const a = await grantBadge(userId, 'ON_A_ROLL', db);
    if (a) earned.push(a);
  }

  // Reliable: 30 distinct days in any single calendar month
  const reliableResult = await db.query(
    `SELECT COUNT(DISTINCT DATE(created_at)) AS active_days
     FROM reviews WHERE reviewer_id = $1
     GROUP BY DATE_TRUNC('month', created_at)
     HAVING COUNT(DISTINCT DATE(created_at)) >= 30
     LIMIT 1`,
    [userId]
  );
  if (reliableResult.rows.length > 0) {
    const a = await grantBadge(userId, 'RELIABLE', db);
    if (a) earned.push(a);
  }

  // Veteran and Lifer: based on span between first and last review
  const spanResult = await db.query(
    `SELECT
       MAX(created_at) - MIN(created_at) >= INTERVAL '6 months'  AS is_veteran,
       MAX(created_at) - MIN(created_at) >= INTERVAL '12 months' AS is_lifer
     FROM reviews WHERE reviewer_id = $1`,
    [userId]
  );
  const span = spanResult.rows[0];
  if (span?.is_veteran) { const a = await grantBadge(userId, 'VETERAN', db); if (a) earned.push(a); }
  if (span?.is_lifer)   { const a = await grantBadge(userId, 'LIFER',   db); if (a) earned.push(a); }

  return earned;
}

// Check and grant feedback quality badges
// Constructive: 10+ reviews marked helpful (feedback_rating = 'up') by resume owners
// Mentor: 50+ helpful reviews
// The Oracle: verdicts align with verified recruiter majority on 80%+ of shared resumes (min 20)
async function checkFeedbackQualityBadges(userId, db = pool) {
  const earned = [];

  // Constructive and Mentor: count upvoted feedback
  const upvoteResult = await db.query(
    `SELECT COUNT(*) AS upvote_count
     FROM reviews
     WHERE reviewer_id = $1 AND feedback_rating = 'up'`,
    [userId]
  );
  const upvotes = parseInt(upvoteResult.rows[0].upvote_count);

  if (upvotes >= 10) { const a = await grantBadge(userId, 'CONSTRUCTIVE', db); if (a) earned.push(a); }
  if (upvotes >= 50) { const a = await grantBadge(userId, 'MENTOR',       db); if (a) earned.push(a); }

  // The Oracle: alignment with recruiter consensus
  const oracleResult = await db.query(
    `WITH recruiter_consensus AS (
       SELECT r.resume_id,
         CASE
           WHEN SUM(CASE WHEN r.verdict = 'pass' THEN 1 ELSE 0 END) >
                SUM(CASE WHEN r.verdict = 'fail' THEN 1 ELSE 0 END)
           THEN 'pass' ELSE 'fail'
         END AS majority_verdict
       FROM reviews r
       JOIN users u ON u.user_id = r.reviewer_id
       WHERE u.user_type = 'recruiter'
       GROUP BY r.resume_id
       HAVING COUNT(*) >= 3
     )
     SELECT
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE uv.verdict::text = rc.majority_verdict) AS aligned
     FROM reviews uv
     JOIN recruiter_consensus rc ON rc.resume_id = uv.resume_id
     WHERE uv.reviewer_id = $1`,
    [userId]
  );
  const oracle = oracleResult.rows[0];
  const total = parseInt(oracle?.total ?? 0);
  const aligned = parseInt(oracle?.aligned ?? 0);
  if (total >= 20 && aligned / total >= 0.8) {
    const a = await grantBadge(userId, 'THE_ORACLE', db);
    if (a) earned.push(a);
  }

  return earned;
}

// Check and grant miscellaneous hidden badges
// Decisive: avg review_duration under 3 seconds with at least 20 reviews
// Night Owl: any review submitted between midnight and 5am UTC
async function checkHiddenMiscBadges(userId, db = pool) {
  const earned = [];

  // Decisive: consistently fast decisions
  const decisiveResult = await db.query(
    `SELECT AVG(review_duration) AS avg_duration, COUNT(*) AS review_count
     FROM reviews WHERE reviewer_id = $1`,
    [userId]
  );
  const { avg_duration, review_count } = decisiveResult.rows[0];
  if (parseInt(review_count) >= 20 && parseFloat(avg_duration) < 3) {
    const a = await grantBadge(userId, 'DECISIVE', db);
    if (a) earned.push(a);
  }

  // Night Owl: reviewed between midnight and 5am UTC
  const nightResult = await db.query(
    `SELECT 1 FROM reviews
     WHERE reviewer_id = $1
       AND EXTRACT(HOUR FROM created_at AT TIME ZONE 'UTC') < 5
     LIMIT 1`,
    [userId]
  );
  if (nightResult.rows.length > 0) {
    const a = await grantBadge(userId, 'NIGHT_OWL', db);
    if (a) earned.push(a);
  }

  return earned;
}

module.exports = {
  BADGES,
  BADGE_TYPES,
  grantBadge,
  checkScreenerBadges,
  checkPassRateBadges,
  checkStreakBadges,
  checkFirstBlood,
  checkApplicantBadges,
  checkAlwaysImproving,
  checkRecruiterBadges,
  checkConsistencyBadges,
  checkFeedbackQualityBadges,
  checkHiddenMiscBadges
};
