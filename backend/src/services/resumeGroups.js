const pool = require('../../db/db');

// Use to create a user group
async function createResumeGroup(ownerId, resumeTitle, jobTitle, industry) {
  const result = await pool.query(
    `INSERT INTO resume_groups (owner_id, resume_title, job_title, industry)
    VALUES ($1, $2, $3, $4)
    RETURNING group_id, owner_id, resume_title, job_title, industry, created_at`,
    [ownerId, resumeTitle, jobTitle, industry ?? null]
  );
  return result.rows[0];
}

async function countResumeGroupsByOwner(ownerId) {
  const result = await pool.query(
    `SELECT COUNT(*) AS count FROM resume_groups WHERE owner_id = $1`,
    [ownerId]
  );
  return parseInt(result.rows[0].count, 10);
}

// Use to load all resume groups owned by id
async function getResumeGroupsByOwner(ownerId) {
  const result = await pool.query(
    `SELECT group_id, owner_id, resume_title, job_title, industry, created_at
    FROM resume_groups
    WHERE owner_id = $1
    ORDER BY created_at DESC`,
    [ownerId]
  );
  return result.rows;
}

// Helper - ignore
async function getOwnedResumeGroup(groupId, ownerId) {
  const result = await pool.query(
    `SELECT group_id, owner_id, resume_title, job_title, industry, created_at
    FROM resume_groups
    WHERE group_id = $1 AND owner_id = $2`,
    [groupId, ownerId]
  );
  return result.rows[0] || null;
}

// Use to get a group with all resume versions in it
async function getOwnedResumeGroupWithResumes(groupId, ownerId) {
  const group = await getOwnedResumeGroup(groupId, ownerId);
  if (!group) {
    return null;
  }
  const resumesResult = await pool.query(
    `SELECT resume_id, group_id, version, file_url, aggregated_score, aggregated_feedback, upload_date
    FROM resumes
    WHERE group_id = $1
    ORDER BY version ASC`,
    [groupId]
  );
  return {
    ...group,
    resumes: resumesResult.rows
  };
}

// Rename group?
async function updateResumeGroup(groupId, ownerId, resumeTitle, jobTitle, industry) {
  const result = await pool.query(
    `UPDATE resume_groups
    SET resume_title = $3,
        job_title = $4,
        industry = $5
    WHERE group_id = $1 AND owner_id = $2
    RETURNING group_id, owner_id, resume_title, job_title, industry, created_at`,
    [groupId, ownerId, resumeTitle, jobTitle, industry ?? null]
  );
  return result.rows[0] || null;
}

// Delete group
async function deleteResumeGroup(groupId, ownerId) {
  const result = await pool.query(
    `DELETE FROM resume_groups
    WHERE group_id = $1 AND owner_id = $2
    RETURNING group_id`,
    [groupId, ownerId]
  );
  return Boolean(result.rows[0]);
}

module.exports = {
  createResumeGroup,
  countResumeGroupsByOwner,
  getResumeGroupsByOwner,
  getOwnedResumeGroup,
  getOwnedResumeGroupWithResumes,
  updateResumeGroup,
  deleteResumeGroup
};
