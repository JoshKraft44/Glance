# Frontend

Angular 21 app for Glance. Angular Material + Tailwind for UI, Capacitor for the mobile shell.

Run it through the root `docker-compose.yml` — see the [root README](../README.md) for setup.

## Structure

```text
src/app/
├── pages/              # route-level components — home, login, signup,
│                       # dashboard, profile, review, upload, admin, recruitment
├── shared/             # reusable UI and utilities
├── services/           # HTTP clients, session state
├── navbar/ footer/     # top-level chrome
├── *.guard.ts          # route guards — auth, standard, recruiter, admin
└── app.routes.ts       # route table
```

Route protection is role-aware. `standardGuard`, `recruiterGuard`, and `adminGuard` gate pages by `user_type`; `authGuard` only checks sign-in.

## Standalone dev (outside Docker)

```bash
npm install
npm start
```

`npm start` runs `ng serve --proxy-config proxy.conf.json`, forwarding `/api` and `/uploads` to `http://localhost:8080`. A backend must be reachable there — either `docker compose up backend db ollama` or `npm run dev` inside `backend/`.

When the backend is in Docker and the frontend is not, use `npm run start:docker` — it swaps in `proxy.docker.conf.json`.

## Build

```bash
npm run build
```

Outputs to `dist/`. The production image (`Dockerfile`, `prod` target) builds this and serves it behind nginx using `nginx.conf`.

## Tests

```bash
npm test
```

Vitest via the Angular CLI test runner.
