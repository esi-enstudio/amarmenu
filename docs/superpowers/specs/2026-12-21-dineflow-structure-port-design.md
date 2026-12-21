# DineFlow page structure in the AmarMenu app — design

## Intent

Bring the page inventory and layout structure of the static `dineflow/` prototype into the real Astro app, using the existing Geist/Vercel design system (`DESIGN.md`, Tailwind tokens in `frontend/src/styles/globals.css`). The prototype is the structural reference; the app remains the source of truth for behaviour and data.

## Goals

- Every prototype page has a corresponding route in `frontend/src/pages/`, using the same structural patterns: marketing shell, auth shell, customer ordering flow, restaurant dashboard with sidebar, platform admin with sidebar.
- Pages that map to Phase 1–3 features use real API data and keep existing working behaviour.
- Pages that belong to later phases (reports top-level analytics are computed from real orders; subscription billing, plans, manual payments, platform users, audit logs, platform settings) ship as clearly labelled **Preview** screens with sample data and no fake mutations.
- Shared shells remove repeated top bars and make the dashboard/platform navigation consistent.
- Customer ordering is split into menu → cart → checkout → tracking, matching the prototype.

## Non-goals

- No new backend phases (realtime, order status transitions, subscription payments, receipts).
- No changes to authentication or tenancy behaviour.
- No restyle: visuals stay on the `DESIGN.md` tokens.

## Approach

1. Shared components: `AuthShell`, `DashboardShell`, `PlatformShell`, `PageHeader`, `StatusPill`, `NavIcon`, plus `src/lib/ui.ts` for class strings and formatting helpers.
2. Add/extend BFF form actions so the new pages use standard form POSTs with redirects: menu update intents, table update intent, staff member actions, restaurant settings update, platform approve/reject/suspend, forgot-password, and ordering `stage` redirect support.
3. Build new routes and migrate existing dashboard/platform pages onto the shells.
4. Small backend read tweak: include the member's user (name/email/phone) in `MembershipResource` when loaded, so the staff page can display team members. No API contract break for existing consumers.

## Page map

| Prototype | App route | Data |
| --- | --- | --- |
| index.html | `/` | existing |
| features.html | `/features` | existing |
| pricing.html | `/pricing` | static plans, preview note |
| login.html | `/login` | real auth, AuthShell |
| register.html | `/register` | real auth, AuthShell |
| forgot-password.html | `/forgot-password` | real backend endpoint |
| menu.html | `/menu/[slug]` (public), `/order/[slug]` (ordering menu) | real |
| cart.html | `/order/[slug]/cart`, `/t/[code]/cart` | real cart |
| checkout.html | `/order/[slug]/checkout`, `/t/[code]/checkout` | real checkout |
| order-tracking.html | `/orders/[number]` | real |
| dashboard.html | `/dashboard` | real KPI + recent orders |
| orders.html | `/dashboard/orders` | real |
| order-detail.html | `/dashboard/orders/[orderId]` | real |
| products.html | `/dashboard/products` | real |
| product-form.html | `/dashboard/products/new`, `/dashboard/products/[id]` | real |
| categories.html | `/dashboard/categories` | real |
| tables.html | `/dashboard/tables` | real QR |
| reports.html | `/dashboard/reports` | computed from real orders |
| staff.html | `/dashboard/staff` | real members API |
| settings.html | `/dashboard/settings` | real restaurant update |
| subscription.html | `/dashboard/subscription` | preview (Phase 6) |
| platform-admin.html | `/platform-admin` | real restaurant counts |
| admin-restaurants.html | `/platform-admin/restaurants` | real + approve/reject/suspend |
| plans.html | `/platform-admin/plans` | preview |
| payments.html | `/platform-admin/payments` | preview |
| admin-users.html | `/platform-admin/users` | preview |
| audit-logs.html | `/platform-admin/audit-logs` | preview |
| platform-settings.html | `/platform-admin/settings` | preview |

`/dashboard/menu` redirects to `/dashboard/products` to keep old links working.

## Decisions

- Sidebars are light (canvas/elevated with hairline borders), not navy, to follow the design system.
- Status pills use the semantic token mapping: blue/link for active/success-like states, warning for pending/invited, error for cancelled/rejected/suspended/unavailable, neutral otherwise.
- Preview screens carry a visible "Preview — Phase X" note so demo data is never mistaken for live data.
- Ordering redirects use an explicit `stage` field (menu/cart/checkout) validated server-side rather than an arbitrary return URL.
