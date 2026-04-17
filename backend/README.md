# Backend

Express API for Glance. Handles authentication, resume uploads, review collection, aggregation, moderation, and LLM-backed feedback summarization.

Run it through the root `docker-compose.yml` — see the [root README](../README.md) for setup.

## Structure

```text
backend/
├── src/
│   ├── index.js          # app bootstrap, middleware wiring
│   ├── routes/           # HTTP handlers, one file per resource
│   ├── services/         # business logic, aggregation, LLM, uploads
│   └── middleware/       # auth, ban enforcement, admin guard, error handler
├── db/                   # schema, seed, migrations, pool, PDF generator
└── uploads/              # local file storage (git-ignored)
```

Routes mount under `/api`. Health checks live at `/api/health` (process) and `/api/health/db` (database reachability).

## Auth

Session-based, Passport under the hood. Two strategies:

- **Google OAuth** — enabled when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are present
- **Email + password** — scrypt-hashed, always available

The `users` table enforces that at least one of `google_id` or `password_hash` is non-null, so every account has a working sign-in path regardless of how it was created.

## Uploads

`/uploads` is a local filesystem store used for development. Contents are git-ignored so test PDFs don't pollute the repo. Add resumes manually to exercise the full flow without seeding.

In production the same endpoint is served from an S3-backed implementation in `src/services/upload.js`. Local filesystem storage doesn't scale past a single backend instance.

## Job titles

`db/job_titles.json` is served as a flat list via GET. This is deliberately simple — easy to edit, no migration required to extend. A future iteration moves this into a dedicated table so admins can manage the list without a redeploy.

## Database

See [`db/README.md`](db/README.md) for schema initialization, seeding, and reset instructions.
