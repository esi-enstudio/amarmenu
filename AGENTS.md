# AGENTS.md — AmarMenu Project Instructions

This file is the primary operating guide for AI coding agents and contributors
working in the AmarMenu repository. Read it before making changes.

## 1. Project Overview

AmarMenu is a multi-restaurant SaaS for QR menus, ordering, and restaurant
operations, built for Bangladesh-first BDT workflows.

- **Status:** Phases 1–7 are implemented in code: Phases 1–5 cover the
  foundation, ordering, staff workflow, and reporting; Phase 6 adds optional
  realtime outbox delivery with polling fallback; Phase 7 adds reasoned order
  exceptions and audited pre-bill unavailable-item adjustments. Realtime
  remains disabled until the browser-cookie, public WSS, signed-publish, and
  deployment gates pass. SaaS Administration remains a separate, unnumbered
  workstream in progress. Production Launch remains deferred/unsequenced.
- **Architecture:** Laravel is the single source of truth for business logic,
  validation, authorization, and tenancy. Astro renders SSR pages and acts as
  a server-side BFF. Browser API calls go only to Astro; the optional
  same-origin Reverb socket carries generic staff refresh hints only.
- **Stack:**
  - Backend: Laravel 13 (PHP ^8.3), Sanctum, PostgreSQL, Redis, Pest, Pint.
  - Frontend: Astro 7 SSR (`@astrojs/node`), TypeScript, Tailwind CSS v4.
  - Infrastructure: Docker Compose, Nginx, Postgres, Redis, queue, scheduler.

Authoritative references:

- `README.md` — setup and repository overview
- `docs/architecture.md` — architecture, BFF, tenancy
- `docs/api-specification.md` — API contract and envelope
- `docs/database-schema.md` — schema
- `docs/security.md` — security controls
- `docs/testing.md` — test commands and phase gates
- `docs/development-roadmap.md` — phase scope and deferred features
- `docs/confirm-modal.md` — custom confirmation modal usage
- `DESIGN.md` — visual system and design tokens
- `backend/AGENTS.md` / `backend/CLAUDE.md` — Laravel/Laravel Boost rules
- `docs/decisions/` — architecture decision records

> Note: `frontend/AGENTS.md` contains stale auto-generated Next.js guidance.
> The frontend is **Astro**, not Next.js. Follow this file and the docs above.

## 2. Repository Layout

```text
backend/        Laravel API (/api/v1), policies, tenancy, migrations, Pest tests
frontend/       Astro SSR app + BFF routes (src/pages/api/*)
docker-compose.yml, nginx/   Docker Compose and Nginx configuration
docs/           Architecture, API, schema, security, testing, decisions, specs
dineflow/       Untracked static prototype reference — not production code
DESIGN.md       Visual design system
```

Key frontend locations:

- `frontend/src/pages/` — Astro pages and BFF API routes
- `frontend/src/components/` — shared UI components and shells
- `frontend/src/layouts/Layout.astro` — global HTML shell (includes the
  global `ConfirmModal`)
- `frontend/src/lib/` — API client, types, cart helpers, dashboard loaders, UI
  utilities
- `frontend/src/middleware.ts` — auth redirect guard for protected routes
- `frontend/src/styles/globals.css` — Tailwind v4 theme tokens and utilities

## 3. Architecture and Non-Negotiable Rules

### 3.1 Laravel is the source of truth
- Never duplicate authorization, pricing, tenancy, or business-rule logic in
  Astro. The frontend may validate for UX, but Laravel must enforce the rule.
- Mutations go through BFF routes (`frontend/src/pages/api/**`) using
  `apiFetch` / `publicApiFetch` from `frontend/src/lib/api.ts`; do not expose
  raw Laravel URLs or tokens to browser JavaScript.
- The optional browser-to-Reverb connection is only a same-origin transport
  for generic `{event_id, schema_version}` hints. It must never carry business
  state or trigger a mutation; authorized HTTP polling remains authoritative.
- Keep API responses on the standard envelope:
  `{ data, meta, errors }`; errors use HTTP status codes and structured error
  entries.

### 3.2 Tenant isolation and authorization
- Shared schema, row-scoped by `restaurant_id`. Tenant context is resolved
  server-side from the authenticated user's active membership via
  `ResolveRestaurant` middleware.
- Never trust client-supplied `restaurant_id`, role, or tenant context.
- If `X-Restaurant-Id` is present, it must match the route restaurant (403).
- Cross-tenant access must return 403/404 without leaking another tenant's
  data. Policies/gates under `backend/app/Policies` enforce permissions.
- Roles/permissions live in `backend/app/Support/Permissions/Permission.php`.
  Do not bypass middleware or policies for convenience.

### 3.3 Auth and BFF security
- Sanctum personal access tokens are stored only in the server-side HttpOnly
  cookie `amarmenu_auth` (SameSite=Lax, Secure in production). Never expose the
  token to browser JS or return it in BFF JSON.
- Guest cart token `amarmenu_cart` is also HttpOnly and cookie-only; the BFF
  forwards it to Laravel as `X-Cart-Token`. Never expose cart tokens in
  API/BFF JSON.
- `.env` files, secrets, and real credentials are never committed.
- Preserve rate limits and validation rules unless the task explicitly changes
  them.

### 3.4 Future-phase features
- Realtime is an optional notification transport, not a source of truth.
  `REALTIME_ENABLED` stays false until its manual deployment/security gates
  pass; staff polling and customer tracking polling remain available.
- Customer tracking must never subscribe to staff Reverb channels. Tracking
  tokens are bearer credentials and must not be logged or sent in referrers.
- SaaS Administration preview/demo routes and cards must keep the visible
  `PreviewBanner` and label sample data clearly.
- Do not assign Production Launch to a numbered phase without a separately
  reviewed roadmap proposal. Phase 7 Order Exceptions is complete; post-bill
  cancellation/repricing and online payment gateways remain out of scope.
- Status labels, money formatting, and UI helpers should use shared utilities
  in `frontend/src/lib/ui.ts` where applicable.

## 4. Backend Conventions (Laravel)

- Follow existing sibling-file conventions and use `php artisan make:*` with
  `--no-interaction` for new Laravel files.
- Use explicit return types and parameter type hints; use PHP 8 constructor
  property promotion where appropriate; always brace control structures.
- Prefer PHPDoc array shapes over inline comments. Use TitleCase for enum keys.
- Use Form Requests for write validation, Eloquent API Resources for responses,
  and UUIDs for externally exposed entities.
- Use factories/seeders for models and tests; test behavior and failure modes,
  especially tenant isolation and authorization.
- Every list endpoint that can grow must be server-side paginated; never return
  an unbounded `->get()` for user-facing lists. Use the shared cursor
  pagination helper (`App\Support\Pagination\CursorPagination`) for scalable
  lists: resolve a bounded `per_page`, use deterministic `orderBy` with a
  unique tie-breaker (for example `created_at desc, id desc`), add a composite
  database index matching the filter and ordering columns, and return
  `meta: {per_page, next_cursor, prev_cursor, has_more}`. Avoid exact `COUNT`
  queries on large tables unless the page explicitly needs a total.
- When changing a migration column, preserve all previously defined attributes
  on that column.
- Cache only low-churn, high-read data (public menu/profile, public table
  lookup, dashboard menu category/product/table lists, platform settings,
  subscription plans). Never cache frequently changing operational data such as
  carts, orders/order status, notifications, subscription payments, audit logs,
  or members; keep those live with indexes, eager loading, and pagination.
- Read cached data through `App\Support\Cache\CacheVersion::remember($scope,
  $key, $callback)` so keys embed the scope version. Store only resolved
  arrays/scalars in cache (never Eloquent models or Carbon objects, because
  `cache.serializable_classes` is `false`). Authorization and tenant checks
  must run before any cache read.
- Models in cache scopes use `App\Models\Concerns\InvalidatesCache` and
  implement `cacheScopes()`; model `saved`, `deleted`, `restored`, and
  `forceDeleted` events bump the scopes immediately (plus an after-commit bump
  inside transactions so concurrent readers cannot re-cache stale data). Bulk
  query deletes bypass model events, so rely on a parent model event or bump
  the relevant scope explicitly. Add tests for both cache hit behavior and
  immediate invalidation after updates/deletes.
- Cache TTL is configured via `AMARMENU_CACHE_TTL` (`amarmenu.cache_ttl`,
  default 3600 seconds); version bumps provide immediate invalidation regardless
  of TTL.
- If any PHP file changes, run Pint before finalizing:
  ```bash
  cd backend && vendor/bin/pint --dirty --format agent
  ```
- If `.ai/rules` exists in `backend/`, follow its path-scoped rules, including
  reading `backend/.ai/rules/index.md` before editing.

## 5. Frontend Conventions (Astro + Tailwind v4)

- Follow the existing visual system in `DESIGN.md` and tokens in
  `frontend/src/styles/globals.css`. Use Geist Sans/Geist Mono, near-white
  canvas, ink text, 1px hairlines, restrained shadows, and accent color only
  where the design system allows it.
- Reuse existing shells and components before creating new ones:
  - `DashboardShell.astro` — restaurant dashboard shell/sidebar
  - `PlatformShell.astro` — platform admin shell
  - `AuthShell.astro` — auth page layout
  - `SiteNav.astro` / `SiteFooter.astro` — marketing navigation/footer
  - `PageHeader.astro`, `StatusPill.astro`, `ProductForm.astro`,
    `PreviewBanner.astro`, `PlatformForbidden.astro`, `TableOrdering.astro`,
    `OrderingPage.astro`
- Do not add new dependencies without approval. Use existing Astro, Tailwind,
  and project helpers.
- Every action button and button-styled link must provide a subtle press
  animation on click. Enabled `<button>` elements use the global rule in
  `frontend/src/styles/globals.css`; button-style links use shared button
  classes in `frontend/src/lib/ui.ts`. Keep disabled buttons static and respect
  reduced-motion preferences.
- Every new or updated page and its UI strings must be added to the Bangla
  translation system at the same time. Use `getLocale` and
  `translate`/`const t = (message) => translate(locale, message)` from
  `frontend/src/lib/i18n.ts`, add Bangla entries for every new English key in
  `banglaMessages`, and keep `LanguageToggle` available in the relevant shell
  or page. Do not hardcode user-facing English text in markup, placeholders,
  `aria-label`/`title` attributes, confirmation attributes, or client-side
  scripts. For dynamic labels (statuses, roles, helper labels), make sure both
  English and Bangla paths are covered, and verify no key is missing from
  `banglaMessages`.
- Table and list pages must paginate on the server, not by fetching every row
  and slicing/filtering in the browser. Use `CursorPagination.astro` with the
  `frontend/src/lib/pagination.ts` helpers, send `cursor`/`per_page` to the
  API, preserve active filters in pagination links, and reset the cursor when
  filters or the selected restaurant change. Pagination text and labels must
  also be translated through `frontend/src/lib/i18n.ts`.
- Every required form field must show a red asterisk (`*`) marker next to its
  label in addition to the native `required` attribute, using
  `<span class="text-error" aria-hidden="true">*</span>` so screen readers rely
  on the input's `required` state. Optional fields must not show the marker.
- Use the shared `FormField.astro` component for visible form controls so
  labels, required markers, hints, and field errors stay consistent. Keep
  native inputs/selects/textareas inside its slot; pass `required` and `error`
  when applicable, and set `aria-invalid="true"` on invalid controls so the
  shared error-border styling applies.
- Always display validation error messages (with `role="alert"`) inside the
  relevant form section, not only at the top of the page, and mark the exact
  field that failed validation in red, using a red border/focus ring (for
  example `border-error` / `focus:border-error` / `focus:ring-error/20`) plus
  `aria-invalid="true"` and an associated error message (`aria-describedby`).
  Do not show only a form-level error when a specific field is invalid.
  When an error identifies a field, show its message only beside that field;
  use a form-level alert only when no specific field is identified.
- Redirected validation/notice messages are one-time only: clear `error`,
  `notice` and `error_field` from the URL after rendering them (or use a
  consumed flash) so a page reload does not replay the old message.
- On validation errors after form submission, preserve and repopulate the
  user's submitted values for all fields (text inputs, textareas, selects and
  checkboxes) instead of resetting them to blank or database defaults. This
  also applies to BFF form handlers that redirect back with an error. Never
  echo password values or repopulate file inputs for security/privacy reasons.
- Keep auth checks/redirects consistent:
  - Protected routes are guarded by `middleware.ts` and each page's
    `loadSession` / `loadPlatformSession` logic.
  - Login `next` redirects must remain local paths.
- Ordering flow is intentionally split:
  `/order/[slug]` (menu) → `/order/[slug]/cart` → `/order/[slug]/checkout`;
  and `/t/[code]` → `/t/[code]/cart` → `/t/[code]/checkout`; tracking lives at
  `/orders/[number]`.
- `/dashboard/menu` redirects to `/dashboard/products`.
- Product edit pages use the product show endpoint. Category and table edit
  pages use list lookups because the backend does not expose show endpoints for
  those resources.
- Use the reusable custom confirmation modal for destructive/confirmation
  actions; follow `docs/confirm-modal.md` (`data-confirm*` attributes on the
  form). Never add new `window.confirm()` / inline `onsubmit="return confirm(...)"`
  handlers. The modal is globally mounted in `Layout.astro`.
- Logout from the dashboard/platform shell must redirect to `/` after clearing
  the auth cookie.

## 6. Commands and Verification

### Local stack
```bash
docker compose up -d
```

Services and ports (Compose): Nginx publishes `8081`; frontend dev app is
expected by Nginx on `3000` (Astro's bare `npm run dev` defaults to `4321`,
so pass `--port 3000` if using the Nginx proxy). Use
`http://localhost:4321/` for direct browser access to the Astro dev server;
use `3000` only when intentionally testing through the Nginx proxy. In local development,
`frontend/.env` commonly points `API_BASE_URL` to
`http://localhost:8081/api/v1`. If the backend is down, server-side fetches
from Astro fail with `TypeError: fetch failed`.

### Frontend checks
```bash
cd frontend
npm run lint        # astro check
npx tsc --noEmit
npm run build
```

### Backend checks and tests
Run the full backend test suite with the explicit test-only environment from
`backend/phpunit.xml` (Compose otherwise overrides `APP_KEY`/cache and tests
fail with `MissingAppKeyException`):

```bash
docker compose run --rm \
  -e APP_ENV=testing \
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file \
  -e BCRYPT_ROUNDS=4 \
  -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array \
  -e DB_CONNECTION=sqlite \
  -e DB_DATABASE=:memory: \
  -e DB_URL= \
  -e MAIL_MAILER=array \
  -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false \
  -e TELESCOPE_ENABLED=false \
  -e NIGHTWATCH_ENABLED=false \
  backend php artisan test
```

For a focused backend test, append `--filter=<TestName>` (or a test file path)
after `php artisan test`.

### Hygiene
- Do not commit generated build output changes (`frontend/dist`,
  `frontend/.astro`) or local env/secret files unless explicitly requested.
  After verification builds, restore tracked generated files so the diff stays
  limited to source changes.
- Do not modify or delete `dineflow/` unless the task explicitly involves that
  reference prototype.
- Do not create documentation files unless requested or updating an existing
  authoritative doc for a behavior/contract change.
- Do not delete tests or unrelated changes from other contributors.

## 7. Definition of Done

Before reporting a task complete:

1. Implement the smallest coherent change that satisfies the request.
2. Respect tenancy, authorization, BFF token handling, and future-phase labels.
   Ensure any new or changed page UI text is translated through
   `frontend/src/lib/i18n.ts` with matching English and Bangla coverage.
   For any list or pagination change, verify server-side cursor pagination,
   deterministic ordering, supporting database index, and pagination boundary
   tests (page size, next/previous cursor, malformed cursor, tenant isolation).
   For any cache change, verify cache hit behavior and immediate invalidation
   after model updates/deletes through the configured cache store.
3. Run the relevant backend tests if backend logic changed, and run Pint if PHP
   files changed.
4. Run `npm run lint`, `npx tsc --noEmit`, and `npm run build` for frontend
   changes.
5. Verify the changed behavior where practical (route/curl/browser/manual smoke)
   and report the exact commands run and outcomes.
6. Review the final diff for unrelated changes, secrets, generated artifacts,
   or accidental regressions.
