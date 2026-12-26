# AmarMenu

Multi-restaurant QR menu & ordering SaaS (Bangladesh-first, BDT).

## Current status
Phases 1–7 are implemented in code. Realtime delivery remains disabled until its
public staging WSS, production proxy, and production acceptance gates pass.
SaaS Administration is a separate workstream in progress. Production Launch
remains unsequenced; repository readiness preparation is underway, while live
deployment gates still require external infrastructure and operator evidence.
Online payment gateways are deferred until after production launch.

## Repository layout
- `backend/` — Laravel API (source of truth for business logic/auth/tenancy)
- `frontend/` — Astro server SSR (TypeScript, Tailwind), BFF proxy to Laravel
- `docker-compose.yml` + `docker-compose.local-staging.yml` +
  `docker-compose.production.yml` + `nginx/` — isolated development,
  local-staging, and production deployment models
- `docs/` — architecture, schema, API, security, deployment, roadmap, testing, decisions

## Prerequisites
- Docker + Docker Compose
- Node.js 22 + npm (frontend checks and optional direct-host development)

## Local setup
1. Copy env examples:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
   - `cp .env.example .env`
2. Set `APP_ORIGIN=http://localhost:8081` in `backend/.env` so generated local
   QR links use the published gateway URL.
3. Build and start the development stack (including Astro):
   - `docker compose up -d --build`
4. Install backend deps & app key (first run):
   - `docker compose run --rm backend composer install`
   - `docker compose run --rm backend php artisan key:generate`
5. Run migrations (and seed dev data):
   - `docker compose run --rm backend php artisan migrate --seed`
6. Create the backend storage link:
   - `docker compose run --rm backend php artisan storage:link`
7. Open the app:
   - Frontend: http://localhost:8081
   - API health: http://localhost:8081/api/v1/health
   - Public menu: http://localhost:8081/menu/{restaurant-slug}

For frontend checks, install the declared npm dependencies in `frontend/`.
Optional direct-host development is separate from the root Compose stack:
`cd frontend && npm run dev -- --port 3000`; use
`frontend/.env.example`'s direct-host API origin in that mode.

## Tests (Phase gates)
- Backend: `docker compose run --rm backend php artisan test`
- Frontend: `cd frontend && npm run lint && npx tsc --noEmit && npm run build`

## Documentation
See `docs/` (architecture, database-schema, api-specification, security, deployment, development-roadmap, testing, confirm-modal) and `docs/decisions/`.
