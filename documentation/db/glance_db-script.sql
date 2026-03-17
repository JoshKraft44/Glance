CREATE TABLE users(
    user_id SERIAL PRIMARY KEY,
    reputation NUMERIC default 0,
    awards NUMERIC default 0,
    type TEXT,
    day_streak NUMERIC default 0
);

CREATE TABLE resumes(
    resume_id NUMERIC PRIMARY KEY,
    job_title TEXT NOT NULL,
    status TEXT,
    internal_ranking NUMERIC,
    upload_date TIMESTAMP NOT NULL DEFAULT current_timestamp,
    owner_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE reviews(
    review_id SERIAL PRIMARY KEY,
    ratio INTEGER CHECK ( ratio>=1 AND ratio<=5),
    feedback TEXT,
    review_duration NUMERIC
)
