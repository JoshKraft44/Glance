# Glance

Crowdsourced resume feedback built around the way resumes actually get read.

## Overview

Recruiters spend roughly seven seconds on a resume before deciding whether it moves forward. That decision happens behind closed doors, and the outcome — ghost or form rejection — gives applicants no signal about why. Generic advice on the internet fills the gap, but it assumes a reader who reads carefully, which isn't the reader applicants actually face.

Glance runs that same screen as a feedback loop instead of a dead end. Users upload a resume; other users — applicants and recruiters — pass or fail it under a ten-second timer and leave two lines of feedback. Verdicts aggregate into a weighted rating, with reviewer weight shaped by reputation, role, and earned badges. The output is a pass rate plus concrete feedback, so a candidate can iterate against the actual screening process without burning real applications to do it.

## Stack

- **Frontend** — Angular 21, Angular Material, Tailwind, Capacitor (mobile shell)
- **Backend** — Express 5, Passport (Google OAuth + email/password), session auth
- **Database** — PostgreSQL 16
- **LLM** — Ollama running `gemma3:1b` for feedback summarization
- **Orchestration** — Docker Compose, separate dev and prod configurations

## Quickstart

The stack runs through Docker Compose. Ollama is a required service, so running the pieces individually outside Docker isn't recommended.

```bash
git clone <repo-url> glance
cd glance

cp .example.env .env
cp backend/.example.env backend/.env
# fill in POSTGRES_* in .env
# fill in SESSION_SECRET (and optionally GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) in backend/.env

docker compose up
```

Once healthy:

- Frontend — <http://localhost:4200>
- Backend — <http://localhost:8080>
- Health — <http://localhost:8080/api/health>

On first startup, the Ollama container pulls `gemma3:1b` before the backend is allowed to start. Subsequent runs reuse the cached model.

For a populated development database, see [`backend/db/README.md`](backend/db/README.md).

## Environment

Two env files, both git-ignored:

| File           | Purpose                                                        |
| -------------- | -------------------------------------------------------------- |
| `.env`         | Postgres credentials consumed by `docker-compose.yml`          |
| `backend/.env` | Backend runtime config — port, Google OAuth, session, Ollama   |

Templates: `.example.env`, `backend/.example.env`. Production variants are suffixed `.prod`.

Google OAuth is optional in development. With `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` unset, the backend falls back to email/password auth only.

## Notes

**Schema changes.** Postgres initializes from `backend/db/schema.sql` only on first volume creation. After editing the schema:

```bash
docker compose down -v
docker compose up
```

This wipes all data. For migrations against an existing volume, apply SQL directly.

**Rebuilding.** Use `docker compose up --build` when the Dockerfile or `package.json` changes.

**Partial stack.** `docker compose up backend` (or `frontend`, `db`) brings up a subset. `backend` pulls in `db`, `ollama`, and `ollama-init` via `depends_on`.

**AI-assisted content.** A handful of seeded content (job titles list, feedback phrase pool) was generated with an LLM. Prompts are kept in [`PROMPTS.md`](PROMPTS.md) for traceability.
