const path = require('path');
const pool = require('../../db/db');
const { deleteFile } = require('./upload');

async function createResume(groupId, ownerId, fileUrl) {
  const groupResult = await pool.query(
    `SELECT group_id
    FROM resume_groups
    WHERE group_id = $1 AND owner_id = $2`,
    [groupId, ownerId]
  );

  if (!groupResult.rows[0]) {
    return null;
  }

  const versionResult = await pool.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS next_version, COUNT(*) AS version_count
    FROM resumes
    WHERE group_id = $1`,
    [groupId]
  );

  const versionCount = parseInt(versionResult.rows[0].version_count, 10);
  if (versionCount >= 5) {
    return { error: 'version_limit_reached' };
  }

  const nextVersion = versionResult.rows[0].next_version;

  const insertResult = await pool.query(
    `INSERT INTO resumes (group_id, version, file_url)
    VALUES ($1, $2, $3)
    RETURNING resume_id, group_id, version, file_url, aggregated_score, aggregated_feedback, upload_date`,
    [groupId, nextVersion, fileUrl]
  );

  return insertResult.rows[0];
}

async function getResumesByOwnedGroup(groupId, ownerId) {
  const result = await pool.query(
    `SELECT r.resume_id, r.group_id, r.version, r.file_url, r.aggregated_score, r.aggregated_feedback, r.upload_date
    FROM resumes r
    JOIN resume_groups g ON g.group_id = r.group_id
    WHERE r.group_id = $1 AND g.owner_id = $2
    ORDER BY r.version ASC`,
    [groupId, ownerId]
  );

  return result.rows;
}

async function getResumeById(resumeId) {
  const result = await pool.query(
    `SELECT resume_id, group_id, version, file_url, aggregated_score, aggregated_feedback, upload_date
    FROM resumes
    WHERE resume_id = $1`,
    [resumeId]
  );

  return result.rows[0] || null;
}

async function getOwnedResumeById(resumeId, ownerId) {
  const result = await pool.query(
    `SELECT r.resume_id, r.group_id, r.version, r.file_url, r.aggregated_score, r.aggregated_feedback, r.upload_date
    FROM resumes r
    JOIN resume_groups g ON g.group_id = r.group_id
    WHERE r.resume_id = $1 AND g.owner_id = $2`,
    [resumeId, ownerId]
  );

  return result.rows[0] || null;
}

async function deleteOwnedResume(resumeId, ownerId) {
  const result = await pool.query(
    `DELETE FROM resumes r
    USING resume_groups g
    WHERE r.group_id = g.group_id
        AND r.resume_id = $1
        AND g.owner_id = $2
    RETURNING r.resume_id, r.file_url`,
    [resumeId, ownerId]
  );

  const deleted = result.rows[0];
  if (!deleted) return false;

  deleteFile(deleted.file_url).catch((err) => {
    console.error('File delete failed:', err);
  });

  return true;
}

function buildResumeFilePath(fileUrl) {
  return path.resolve(process.cwd(), fileUrl);
}

module.exports = {
  createResume,
  getResumesByOwnedGroup,
  getResumeById,
  getOwnedResumeById,
  deleteOwnedResume,
  buildResumeFilePath
};
