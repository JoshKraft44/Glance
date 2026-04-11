-- Enums to avoid 0/1 true/false values for binary db entries
CREATE TYPE user_type AS ENUM ('standard', 'recruiter', 'admin');
CREATE TYPE verdict_type AS ENUM ('pass', 'fail');
CREATE TYPE feedback_rating_type AS ENUM ('up', 'neutral', 'down');

-- ON DELETE CASCADE enforces existence of information
-- aids the administrator user role 
-- deleted/banned accounts have all related information also deleted

CREATE TABLE users (
    user_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email            VARCHAR(255) NOT NULL UNIQUE,
    google_id        VARCHAR(255) UNIQUE,
    password_hash    VARCHAR(255),
    user_type        user_type NOT NULL DEFAULT 'standard',
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    reputation       INTEGER NOT NULL DEFAULT 0,
    is_banned        BOOLEAN NOT NULL DEFAULT FALSE,
    banned_at        TIMESTAMP,
    ban_reason       TEXT,
    admin_notes      TEXT,
    display_name     VARCHAR(255),
    role_title       VARCHAR(255),
    country          VARCHAR(255),
    CHECK (google_id IS NOT NULL OR password_hash IS NOT NULL) -- users can sign in with either
);

CREATE TABLE resume_groups (
    group_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    resume_title VARCHAR(255) NOT NULL,
    job_title    VARCHAR(255) NOT NULL,
    industry     VARCHAR(100), 
    created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE resumes (
    resume_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id            UUID NOT NULL REFERENCES resume_groups(group_id) ON DELETE CASCADE,
    version             INTEGER NOT NULL DEFAULT 1, -- likely to be user defined
    file_url            VARCHAR(255) NOT NULL,
    aggregated_score    INTEGER NOT NULL DEFAULT 0,
    aggregated_feedback TEXT,
    upload_date         TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (group_id, version) -- can't have more than one per title/version
);

CREATE TABLE reviews (
    review_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id       UUID NOT NULL REFERENCES resumes(resume_id) ON DELETE CASCADE,
    reviewer_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    verdict         verdict_type NOT NULL,
    feedback        TEXT,
    feedback_rating feedback_rating_type,           -- set by resume owner after reviewing feedback
    review_duration INTEGER NOT NULL,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE          (resume_id, reviewer_id) -- enforce single user reviews
);

CREATE TYPE verification_status_type AS ENUM ('pending', 'approved', 'denied');

CREATE TABLE recruiter_verifications (
    verification_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    linkedin_url     VARCHAR(255),
    company          VARCHAR(255) NOT NULL,
    job_title        VARCHAR(255) NOT NULL,
    status           verification_status_type NOT NULL DEFAULT 'pending',
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    reviewed_at      TIMESTAMP,
    UNIQUE (user_id) -- one verification request per user
);

CREATE TABLE awards (
    award_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    award_name  VARCHAR(255) NOT NULL,
    award_type  VARCHAR(255),
    awarded_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, award_name) -- prevent duplicate badges per user
);

CREATE TYPE admin_action_type AS ENUM ('ban', 'unban', 'role_change', 'flag_reviewed', 'flag_dismissed', 'review_deleted', 'resume_deleted');
CREATE TYPE flag_target_type AS ENUM ('user', 'resume', 'review');
CREATE TYPE flag_status_type AS ENUM ('pending', 'reviewed', 'dismissed');

CREATE TABLE flags (
    flag_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id   UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    target_type   flag_target_type NOT NULL,
    target_id     UUID NOT NULL,
    reason        TEXT,
    status        flag_status_type NOT NULL DEFAULT 'pending',
    created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
    reviewed_at   TIMESTAMP,
    UNIQUE (reporter_id, target_type, target_id) -- one flag per user per target
);

-- Indexes for frequently queried foreign keys
CREATE INDEX idx_resume_groups_owner_id ON resume_groups(owner_id);
CREATE INDEX idx_resume_groups_industry ON resume_groups(industry);
CREATE INDEX idx_reviews_reviewer_id ON reviews(reviewer_id);
CREATE INDEX idx_reviews_resume_id ON reviews(resume_id);

CREATE TABLE admin_logs (
    log_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    action      admin_action_type NOT NULL,
    target_id   UUID NOT NULL,
    details     TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE recruiter_shortlists (
    shortlist_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    resume_id    UUID NOT NULL REFERENCES resumes(resume_id) ON DELETE CASCADE,
    notes        TEXT,
    created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, resume_id)
);

CREATE INDEX idx_shortlists_user_id ON recruiter_shortlists(user_id);
