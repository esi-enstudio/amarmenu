# AmarMenu

Multi-restaurant QR menu & ordering SaaS (Bangladesh-first, BDT).

## Current: Phase 2 (Restaurant & Menu Management)
Phase 1 foundation is complete (Next.js BFF + Laravel API + PostgreSQL/Redis/Nginx, auth, restaurant membership, roles/permissions, strict tenant isolation). Phase 2 adds tenant-scoped menu categories/products with image upload and a public browse-only menu by restaurant slug. QR, ordering, realtime, and subscriptions come in later phases.

## Repository layout
- `backend/` — Laravel API (source of truth for business logic/auth/tenancy)
- `frontend/` — Next.js App Router (TypeScript, Tailwind), BFF proxy to Laravel
- `infra/` — Docker Compose + Nginx
- `docs/` — architecture, schema, API, security, deployment, roadmap, testing, decisions

## Prerequisites
- Docker + Docker Compose

## Local setup (Docker)
1. Copy env examples:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
   - `cp infra/.env.example infra/.env`
2. Build and start:
   - `docker compose -f infra/docker-compose.yml up -d --build`
3. Install backend deps & app key (first run):
   - `docker compose -f infra/docker-compose.yml run --rm backend composer install`
   - `docker compose -f infra/docker-compose.yml run --rm backend php artisan key:generate`
4. Run migrations (and seed dev data):
   - `docker compose -f infra/docker-compose.yml run --rm backend php artisan migrate --seed`
5. Open the app:
   - Create storage link for menu images: `docker compose -f infra/docker-compose.yml run --rm backend php artisan storage:link`
   - Frontend (via Nginx): http://localhost:8080
   - API health: http://localhost:8080/api/v1/health
   - Public menu: http://localhost:8080/menu/{restaurant-slug}

## Tests (Phase gates)
- Backend: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test`
- Frontend: `docker compose -f infra/docker-compose.yml run --rm frontend npm run lint && docker compose -f infra/docker-compose.yml run --rm frontend npx tsc --noEmit && docker compose -f infra/docker-compose.yml run --rm frontend npm run build`

## Documentation
See `docs/` (architecture, database-schema, api-specification, security, deployment, development-roadmap, testing) and `docs/decisions/`.
