# AmarMenu

Multi-restaurant QR menu & ordering SaaS (Bangladesh-first, BDT).

## Current: Phase 3 (QR Ordering)
Phase 1 foundation, Phase 2 menu management, and Phase 3 QR ordering are complete (Astro BFF + Laravel API + PostgreSQL/Redis/Nginx, auth, restaurant membership, roles/permissions, strict tenant isolation, tenant-safe tables, guest carts, counter-pay dine-in/takeaway orders, public tracking, staff order views). Realtime, payments, receipts, and subscriptions come in later phases.

## Repository layout
- `backend/` — Laravel API (source of truth for business logic/auth/tenancy)
- `frontend/` — Astro server SSR (TypeScript, Tailwind), BFF proxy to Laravel
- `infra/` — Docker Compose + Nginx
- `docs/` — architecture, schema, API, security, deployment, roadmap, testing, decisions

## Prerequisites
- Docker + Docker Compose

## Local setup
1. Copy env examples:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
   - `cp infra/.env.example infra/.env`
2. Build and start Docker backend services:
   - `docker compose -f infra/docker-compose.yml up -d --build`
3. Install backend deps & app key (first run):
   - `docker compose -f infra/docker-compose.yml run --rm backend composer install`
   - `docker compose -f infra/docker-compose.yml run --rm backend php artisan key:generate`
4. Run migrations (and seed dev data):
   - `docker compose -f infra/docker-compose.yml run --rm backend php artisan migrate --seed`
5. Create the backend storage link:
   - `docker compose -f infra/docker-compose.yml run --rm backend php artisan storage:link`
6. Start the frontend locally (Docker-free):
   - `cd frontend`
   - `npm install`
   - `npm run dev`
7. Open the app:
   - Frontend: http://localhost:3000
   - API health: http://localhost:8081/api/v1/health
   - Public menu: http://localhost:3000/menu/{restaurant-slug}

## Tests (Phase gates)
- Backend: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test`
- Frontend: `cd frontend && npm run lint && npx tsc --noEmit && npm run build`

## Documentation
See `docs/` (architecture, database-schema, api-specification, security, deployment, development-roadmap, testing, confirm-modal) and `docs/decisions/`.
