# Database Seed Help

The seed script populates the database with fake users, resume groups, resumes, reviews, and awards for local development and testing. The config constants in `seed.js` can be adjusted freely, with one exception:

- `RESUME_COUNT` in `seed.js` must match the `RESUME_COUNT` in `resume_generator.py` (both default to 50)

All seed constants are at the top of `seed.js`.

Seed script **MUST** be executed via Docker.

## Prerequisites

- **Docker** and **Docker Compose** installed and running
- **Python 3** with `reportlab` installed (`pip install reportlab`)
- **`.env`** file at the project root with database credentials (see `.example.env`)

## Setup Steps

Run these in order from the project root:

### 1. Start all services

```bash
docker compose up -d
```

The schema is automatically applied on first container creation via `docker-entrypoint-initdb.d`. Database credentials are read from the root `.env` file.

### 2. Generate seed resume PDFs

```bash
python backend/db/resume_generator.py
```

This creates 50 PDFs in `backend/uploads/seed/`.

### 3. Run the seed script

```bash
docker exec -it seng513-202601-pg-28-backend-1 node db/seed.js
```

This runs inside the Docker container where the database connection is already configured. It inserts users, resume groups, resumes, reviews, and awards within a single transaction. If anything fails, all changes are rolled back.

## Resetting

To wipe everything and start fresh:

```bash
docker compose down -v
rm -rf backend/uploads/seed
docker compose up -d
python backend/db/resume_generator.py
docker exec -it seng513-202601-pg-28-backend-1 node db/seed.js
```

Note: `docker compose down -v` removes the database volume, so the schema is re-applied on next startup. This removes all data, not just seed data.
