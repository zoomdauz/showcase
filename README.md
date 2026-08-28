# Zoomda — Platform Engineering Showcase

**Zoomda** is a multi-tenant SaaS platform that gives restaurants, cafés and food retailers in
Uzbekistan their own ordering channels — website, mobile apps, Telegram Mini App, call centre, CRM,
courier app, self-service kiosk and table ordering — instead of renting visibility from a delivery
aggregator.

In production since 2023 · **1000+ venues** in Tashkent, Samarkand and Bukhara · brands include
Feedup, Nomdor, Axmad Oltin Joja, Beshqozon, Fish and Bread and Safia.

---

## See it running

This is a live commercial platform, not a prototype. Every link below is a production tenant served
by the code described in this repository:

| | |
|---|---|
| **[zoomda.uz](https://zoomda.uz)** | The platform itself |
| **[mixburger.uz/en](https://mixburger.uz/en)** | A tenant's website — menu, checkout, delivery zones, English locale |
| **[nomdor.uz](https://nomdor.uz)** | Another tenant, fully separate database and brand |
| **[beshqozon.uz](https://beshqozon.uz)** · **[feedup.uz](https://feedup.uz)** | …and roughly a thousand more |

Each of those domains resolves to a different tenant of the same Go binary, backed by its own
isolated PostgreSQL database. Each tenant's Telegram Mini App is linked from the footer of its own
site.

---

## The product

<p align="center">
  <img src="docs/call-centre.jpg" width="88%" alt="Call centre dashboard: call volume, answer rate, average handling time, peak hour, per-operator statistics, hourly and daily distribution, inline recording playback">
</p>

**Call centre** — operators take phone orders while the system creates the order, resolves the caller
against the customer database and pushes it to the POS. The figures shown are from a production
tenant: 12,415 calls, 86.94% answered, 1:09 average handling time.

<p align="center">
  <img src="docs/telegram-mini-app.jpg" width="44%" alt="Telegram Mini App: menu, product cards, basket">
  <img src="docs/mobile-app.jpg" width="44%" alt="Customer mobile app: categories, menu, profile with cashback QR code">
</p>

**Telegram Mini App and mobile app** — the same catalogue, basket and checkout, delivered as a
Telegram Mini App (no installation) and as branded iOS and Android applications with loyalty,
saved addresses and push notifications.

<p align="center">
  <img src="docs/courier-app.jpg" width="44%" alt="Courier app: route map, order card with customer, address, delivery window and status controls">
  <img src="docs/loyalty.jpg" width="44%" alt="Loyalty: promo codes, points balance and redemption slider, stamp card, gift reveal">
</p>

**Courier app and loyalty** — live routing and status updates for couriers; cashback, promo codes,
triggers, tiers and gamification for guests, integrated with iiko card.

<p align="center">
  <img src="docs/analytics.jpg" width="88%" alt="Analytics: average order value, sales count, conversion, traffic sources, sales trend over time">
</p>

**Analytics** — average order value, conversion, repeat purchase behaviour, RFM and LTV segmentation,
campaign and push attribution, per-branch and per-franchisee breakdowns.

> Screens are captured from production tenants. The platform ships Uzbek, Russian and English
> locales; these particular captures are in Russian.

---

## The problem Zoomda solves

A restaurant in Uzbekistan that wants to sell online has essentially one option: list on an
aggregator. That costs up to **35% of revenue per order**, and it costs more than money — the
aggregator owns the customer. The restaurant never learns who ordered, cannot contact them again,
cannot run its own loyalty programme, and builds the aggregator's brand instead of its own.

Zoomda gives each restaurant its own sales channels under its own brand, its own customer database
and its own loyalty mechanics — for a fixed fee per order instead of a share of revenue.

---

## About this repository

This repository publishes **a representative part of the Zoomda source code**, prepared for
technical evaluation. It is not the full platform.

Zoomda processes real orders and real payments for a thousand businesses and holds their customers'
data. Publishing everything would expose payment signature schemes, per-tenant configuration and the
database schema of every client we serve. What is published here is the part that can be shown
safely and still demonstrates how the system is built.

**Backend (Go)**

| Directory | What it is | Lines |
|---|---|---|
| [`backend/pkg/jobs/`](backend/pkg/jobs) | Deferred task queue for tenant work — the most interesting piece of infrastructure in the platform | 775 |
| [`backend/pkg/logger/`](backend/pkg/logger) | Structured logging with tenant context on every record | 445 |
| [`backend/pkg/middleware/`](backend/pkg/middleware) | Subdomain → tenant resolution: the entry point of the multi-tenant request chain | ~180 |
| [`backend/pkg/sse/`](backend/pkg/sse) | Server-Sent Events hub delivering live order updates to CRM operators | 120 |
| [`backend/pkg/hash/`](backend/pkg/hash) · [`humanizer/`](backend/pkg/humanizer) · [`formatter/`](backend/pkg/formatter) | Shared utilities: password hashing, phone and URL normalisation | ~95 |

**Telegram Mini App (React 19 / TypeScript strict)**

| Directory | What it is | Lines |
|---|---|---|
| [`mini-app/src/hooks/`](mini-app/src/hooks) | `useTelegram` — a hand-written typed wrapper over the Telegram WebApp API (Bot API 8.0+), plus geolocation, address search, attribution, lazy mounting and analytics hooks | ~2,200 |
| [`mini-app/src/stores/`](mini-app/src/stores) | Zustand stores for auth, checkout, favourites, system and UI state, with persistence and unit tests | ~1,300 |
| [`mini-app/src/utils/`](mini-app/src/utils) | Axios layer with token refresh on 401, the complete endpoint surface, query client configuration | ~900 |
| [`mini-app/src/components/ui/`](mini-app/src/components/ui) | UI primitives | ~700 |
| [`mini-app/src/types/`](mini-app/src/types) | Domain types — the typed mirror of the API contract | ~600 |

The front end is published because it is already public: it ships to every user's browser as a
bundle. Reading it as source is simply more pleasant than reading it minified.

**Services**

| Directory | What it is | Lines |
|---|---|---|
| [`telegram-bot/`](telegram-bot) | Complete service: webhook bot mapping a branded domain to its Telegram Mini App | ~140 |
| [`feedback-bot/`](feedback-bot) | Complete service: trilingual (RU/UZ/EN) customer complaint intake | ~430 |
| [`api/PUBLIC_API.md`](api/PUBLIC_API.md) | The public API contract consumed by every client application | — |

Full architecture write-up: **[ARCHITECTURE.md](ARCHITECTURE.md)**

> **A note on language.** Zoomda is built by a team in Tashkent and the working language of the
> codebase is Russian, so inline code comments are in Russian. Every module is documented in English
> in this README and in `ARCHITECTURE.md`, and all identifiers, API fields and types are in English.

---

## Architecture

```mermaid
flowchart TD
    W["Website"] --> NG
    TMA["Telegram Mini App"] --> NG
    APP["iOS / Android app"] --> NG
    KIOSK["Kiosk · QR table ordering"] --> NG
    CRM["CRM · call centre"] --> NG
    CUR["Courier app"] --> NG
    EXT["POS terminals · aggregators · payment webhooks"] --> NG

    NG["nginx — TLS, per-brand domains"] --> API
    API["Go API (Gin) — one binary, every tenant"] --> SUB
    SUB["SubdomainMiddleware<br/>request host → tenant name"] --> TEN
    TEN["TenantMiddleware<br/>tenant name → *gorm.DB"]

    TEN --> DB1[("Tenant A database")]
    TEN --> DB2[("Tenant B database")]
    TEN --> DBN[("… 1000+ isolated databases")]

    API --> SH[("Shared database<br/>tenant registry · job queue · panel")]
    SH --> JOB["pkg/jobs worker<br/>sleeps until the nearest run_at"]
    JOB -.opens a pool only for<br/>the tenant whose job is due.-> DB2
```

**One database per tenant.** Every client gets an isolated PostgreSQL database and its own
subdomain. A single Go binary serves all of them: the subdomain on the incoming request selects the
connection pool, and no query can cross a tenant boundary because a handler never holds more than one
tenant's `*gorm.DB`.

This is the decision that shapes everything else in the system — including the problem below.

---

## Engineering highlights

### 1. `pkg/jobs` — why a task queue replaced the cron fan-out

Most deferred work on the platform has a moment that is known in advance from a business event: a
stop-list entry expires at 14:30, an order the kitchen has not accepted within N minutes must alert a
manager, a pre-order must reach the POS terminal at the scheduled time.

The obvious implementation — a cron job that sweeps every tenant on a schedule — is the wrong shape
for one-database-per-tenant. Each sweep opened a connection pool for **every** client just to run a
`SELECT` that was almost always empty. With hundreds of tenants and five jobs starting at `:00`,
PostgreSQL answered with `too many clients`. Work also arrived late: a task due at 14:30 ran whenever
the next sweep happened.

`pkg/jobs` inverts it. The due time is written as a row in the **shared** database at the moment the
business event happens. A single worker sleeps until the nearest `run_at`, wakes, and opens a pool for
**only** the tenant whose task is due. Handlers register at start-up (`jobs.Register`) and each returns
one of five outcomes that `decide()` turns into a state transition:

- success → `done`
- `Again(at)` → back to `pending` at a new time, **without** consuming an attempt (the handler chose to defer; deferring is not failing)
- `ErrDrop` → `cancelled` (the reason disappeared — the order was accepted after all)
- `ErrGiveUp` → `failed` immediately, no retry
- any other error → retry with backoff until attempts are exhausted

`decide()` is a pure function over `(job, error, now) → field updates`, which is why the whole state
machine is unit-tested without a database ([`decide_test.go`](backend/pkg/jobs/decide_test.go)).

Cron still exists, but only for genuine periodicity — nightly cleanups and recalculations — and the
schedule spreads those across different minutes of the hour for the same connection-limit reason.

### 2. Tenant resolution that fails in the right direction

[`middleware/tenant.go`](backend/pkg/middleware/tenant.go) resolves the subdomain, checks the tenant's
billing status and attaches the right database handle. Two details are deliberate:

- A suspended or blocked tenant is rejected **before** a pool is opened, and the API returns one
  generic message for both states — the platform's internal status gradation is not disclosed to
  client applications.
- If the shared database is unreachable, the status check **fails open** rather than closed. A
  transient shared-DB problem must not take every tenant on the platform offline at once; a missing
  tenant is caught a few lines later when the pool fails to open.

### 3. `useTelegram` — typing a moving target

Telegram's WebApp API has no official TypeScript definitions and gains methods with every Bot API
release. [`mini-app/src/hooks/useTelegram.ts`](mini-app/src/hooks/useTelegram.ts) is a hand-maintained
typed surface over it — viewport and safe-area insets, back button, haptics, fullscreen, biometrics,
closing confirmation — with every call wrapped defensively, because a method that exists on Telegram
Desktop may be missing in the in-app browser on an older iOS build. Safe-area insets are re-exported
as CSS custom properties so layout code never touches the Telegram object directly.

### 4. JWT signing-key rotation without logging everyone out

Tokens are RS256-signed and always carry a `tenant` claim. Rotating the key pair naïvely would
invalidate every session on the platform at once — Mini Apps, CRM, POS terminals and integrations
together. The API therefore signs with the new key but **verifies against both** the current and the
previous public key, for exactly as long as the longest-lived refresh token can survive. The previous
key is then removed; while the window is open a compromised old key still verifies, so it is treated
as a liability to close rather than a setting to leave on.

### 5. An API contract that is treated as immutable

Nine independent client types read this API: the website, the Telegram Mini App, iOS and Android
apps, the CRM, POS terminals, the courier app, self-service kiosks and aggregator integrations. Most
cannot be redeployed on our schedule — a POS terminal in a restaurant updates when the restaurant
lets it.

So the contract is frozen by policy: field names, types, URLs and HTTP status codes never change, and
the only permitted evolution is **adding optional fields**. The rule is enforced in review — the
repository ships an `api-contract-guard` agent that checks a proposed change against every known
consumer before it can be merged.

### 6. Security invariants covered by tests, not by discipline

The super-admin panel enforces rules that are easy to state and easy to break by accident: an
administrator cannot grant a permission they do not themselves hold; cannot modify their own role;
cannot change another user's password without holding `users.password` **and** re-entering their own;
and a manager's client scope applies to every endpoint without exception. Each of these is a test. A
red test there is treated as an open hole, not as a stale expectation.

---

## Tech stack

**Backend** — Go 1.26, Gin, GORM, PostgreSQL (one database per tenant), Redis, Casbin (RBAC),
zerolog, JWT RS256, Firebase Cloud Messaging, OpenTelemetry.

**Telegram Mini App** — React 19, Vite 7, TypeScript 5.9 (strict), HeroUI, Tailwind CSS 4, Zustand,
TanStack Query, react-hook-form, Zod, Vitest, Bun.

**CRM** — React 18, TypeScript, Vite, TanStack Query, material-react-table, SIP.js (call centre),
WebSocket for live order updates, react-intl (RU/UZ/EN).

**Super-admin panel** — React 19, Vite 7, TypeScript (strict), shadcn/ui, Tailwind CSS 4.

**Services** — Node.js, Telegraf, Express.

**Integrations** — POS: iiko, r_keeper, Billz. Payments: Payme, Click, Uzum, Rahmat. Aggregators and
delivery: Yandex Eats, Yandex Delivery, Yandex Retail, Wolt, Uzum Tezkor, Uzum Delivery, Taxi
Millennium, Noor.

---

## What is not published, and why

Deliberately excluded:

- **Payment and POS integrations** — signature schemes and webhook verification for Payme, Click,
  Uzum, Rahmat, iiko and r_keeper. Publishing these would hand an attacker the exact shape of the
  requests our payment webhooks trust.
- **Database schema and migrations** — the operational schema of a thousand clients.
- **Super-admin panel backend** — tenant provisioning, billing and role management.
- **Business logic** — delivery zone pricing, loyalty accrual and burn rules, promo grading.
- **The CRM's vendor theme** — a commercially licensed third-party UI kit we may not redistribute.
- **All credentials, TLS material and environment configuration.** Every key in the published front
  end is read from `import.meta.env.VITE_*`; none is in source.

The repository is scanned for leaked secrets (`gitleaks`) before anything is pushed.

---

## Running the code

The two Telegram services are complete and self-contained — `npm install && node index.js` in either
`telegram-bot/` or `feedback-bot/` runs them against a bot token supplied at the webhook URL.

The Go packages and the Mini App directories are **extracts from the platform monorepo**, not
standalone modules. They import siblings that are not published here (database pooling, shared models,
page components), so they are meant to be read rather than built. Unit tests are included —
`pkg/jobs/decide_test.go`, `mini-app/src/hooks/useTelegram.test.ts`,
`mini-app/src/stores/*.test.ts` — because they document intended behaviour more precisely than prose.

---

## Licence

**Copyright © Zoomda. All rights reserved.**

This source code is published for evaluation and demonstration purposes only. It is **not** open
source. No licence is granted to use, copy, modify, distribute or create derivative works from any
part of it. See [LICENSE](LICENSE).

---

## Contact

Zoomda · Tashkent, Yakkasaray district, Urikzor street 7
· [info@zoomda.uz](mailto:info@zoomda.uz) · +998 (90) 823-33-83 · [zoomda.uz](https://zoomda.uz)
