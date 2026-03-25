# Database Seed Help

The seed script populates the database with fake users, resume groups, resumes, reviews, and awards for local development and testing. The config constants in `seed.js` can be adjusted freely, with one exception:

- `RESUME_COUNT` in `seed.js` must match the `RESUME_COUNT` in `resume_generator.py` (both default to 50)

All seed constants are at the top of `seed.js`

## Prerequisites

- **Docker** and **Docker Compose** installed, running
- **Python 3** with `reportlab` installed (`pip install reportlab`) 
- **Node.js** with dependencies installed (`npm install` from `backend/`)
- **`.env`** file in `backend/` with your database connection variables (see `.example.env`)

## Setup Steps

Run these in order from the project root - ensure docker is running:

### 1. Start the database

```bash
docker compose up -d db
```

The schema is automatically applied on first container creation via `docker-entrypoint-initdb.d`.

### 2. Generate seed resume PDFs

```bash
cd backend 
python db/resume_generator.py
```

This creates 50 PDFs in `backend/uploads/seed/`.

### 3. Run the seed script

```bash
cd backend 
node db/seed.js
```

This inserts users, resume groups, resumes, reviews, and awards into the database within a single transaction. If anything fails, all changes are rolled back.

## Resetting

To wipe everything and start fresh:

```bash
docker compose down -v
rm -rf backend/uploads/seed # deletes seeded pdfs
docker compose up -d db
cd backend && python db/resume_generator.py && node db/seed.js
```

Note: `docker compose down -v` removes the database volume, so the schema is re-applied on next startup. This removes all data, not just seed data.
