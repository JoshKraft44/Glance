-- Migration: add industry tag to resume_groups
-- Run once against the live database:
--   psql $DATABASE_URL -f migrate_industry.sql

ALTER TABLE resume_groups
  ADD COLUMN IF NOT EXISTS industry VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_resume_groups_industry ON resume_groups(industry);
