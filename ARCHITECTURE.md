# Zoomda — Architecture

This document describes how the Zoomda platform is put together. It covers the parts of the system
that are not published in this repository as well as the parts that are, so that the extracted code
can be read in context.

---

## 1. System map

Zoomda is a monorepo of seven deployable units serving a single platform.

| Unit | Stack | Role |
|---|---|---|
| **API** | Go, Gin, GORM, PostgreSQL | One binary serving every tenant: public ordering API, CRM API, integration webhooks |
| **Cron** | Go | Genuine periodicity only — nightly cleanups, recalculations, aggregator menu pushes |
| **Super-admin panel** | Go + React 19 / shadcn/ui | Separate binary and port: tenants, billing, administrators, roles, audit |
| **Telegram Mini App** | React 19, Vite, HeroUI, Zustand | Customer ordering inside Telegram |
| **CRM** | React 18, TypeScript, SIP.js | Operator and manager workplace: orders, call centre, menu, analytics |
| **Telegram bot** | Node, Telegraf, Express | Maps a branded domain to that brand's Mini App |
| **Feedback bot** | Node, Telegraf, Express | Trilingual complaint intake |

Roughly 265,000 lines of application code in total.

---

## 2. Multi-tenancy

### 2.1 The model

Each client is a **tenant**: an isolated PostgreSQL database plus a subdomain
(`<tenant>.zoomda.uz`, or a fully branded domain such as `theburger.uz`). A shared database,
`zoomda_clients`, holds the tenant registry, the deferred job queue and the super-admin panel's own
data. It holds no operational business data.

We chose database-per-tenant over a shared schema with a `tenant_id` column for three reasons:

1. **Isolation is structural, not conditional.** A missing `WHERE tenant_id = ?` in a shared-schema
   design leaks one restaurant's customers to another. Here the handler physically holds only one
   tenant's connection, so the class of bug does not exist.
2. **Per-client operations.** A tenant can be backed up, restored, moved to another host or
   exported independently — which matters when a client leaves and asks for their data.
3. **Blast radius.** A runaway query degrades one client, not the platform.

The cost is real and is discussed in §3: PostgreSQL connection limits become the binding constraint
on everything the platform does in the background.

### 2.2 The request chain

```mermaid
flowchart LR
    REQ["Incoming request<br/>Host: tenant.zoomda.uz"] --> SUB
    SUB["SubdomainMiddleware<br/>sets tenant in context"] --> TEN
    TEN["TenantMiddleware"] --> CHK{"Tenant status<br/>in shared DB"}
    CHK -->|suspended / blocked| REJ["403 — generic message,<br/>no pool opened"]
    CHK -->|active| POOL["Resolve *gorm.DB<br/>from the pool cache"]
    CHK -->|shared DB unreachable| POOL
    POOL --> H["Handler<br/>h.GetDB(c)"]
```

Handlers obtain the database exclusively through `h.GetDB(c)`. The `Handler` struct also carries
`h.db`, which is the **shared** database — using it for business data is a bug, and one the
codebase's review rules call out explicitly, because it is the one mistake that could cross a tenant
boundary.

Background work never receives a `*gin.Context`. Goroutines and cron tasks resolve their own handle
through `database.GetTenantDB(tenant, sharedDb)`.

Published here: [`backend/pkg/middleware/tenant.go`](backend/pkg/middleware/tenant.go).

---

## 3. Deferred work: the constraint that shaped the design

### 3.1 The failure

Much of what the platform does is scheduled by a business event rather than by the clock:

- a stop-list entry ("we've run out of salmon") expires at a set time;
- an order the kitchen has not accepted within N minutes must escalate to a manager;
- a customer's pre-order must reach the POS terminal at the requested time, not before.

Implemented as cron, each of these became a sweep across every tenant database. Each sweep opened a
connection pool per client to run a query that was almost always empty. Five such jobs were scheduled
at `:00` and `:30`. With a pool of up to 50 connections per process, PostgreSQL began refusing
connections with `too many clients` — and the work itself was late by up to the sweep interval.

### 3.2 The fix

Two changes, in order.

**Spread the remaining cron.** No two scheduled tasks now start in the same minute of the hour. This
alone stopped the connection exhaustion. It is a mitigation, not a design.

**Move event-scheduled work into a queue.** `pkg/jobs` writes the due time as a row in the *shared*
database at the moment the business event occurs. One worker sleeps until the nearest `run_at`, wakes
when it arrives (or immediately, when a new job is scheduled earlier than the one it was waiting
for), and opens a pool for **only** the tenant whose job is due.

The scan is now O(pending jobs) instead of O(tenants), it happens against a single database, and the
job runs at its actual due time.

### 3.3 Outcomes and retries

A handler returns one of five things, and `decide()` — a pure function of `(job, error, now)` —
turns that into a set of field updates:

| Handler returns | Result | Attempt consumed |
|---|---|---|
| `nil` | `done`, last error cleared | — |
| `Again(at)` | back to `pending` at `at` | **no** — the handler chose to defer; deferring is not failing |
| `ErrDrop` | `cancelled` — the reason disappeared (the order was accepted after all) | — |
| `ErrGiveUp` | `failed` immediately, no retry | yes |
| any other error | retry with backoff until attempts are exhausted | yes |

Because `decide()` touches no database, the whole state machine is unit-tested directly:
[`decide_test.go`](backend/pkg/jobs/decide_test.go).

Two earlier schedulers (`posschedule` for POS pre-orders, `notifications` for scheduled campaigns)
still run separately; `pkg/jobs` is their generalisation and they are being migrated onto it, each
with its own rollout.

Published here: [`backend/pkg/jobs/`](backend/pkg/jobs).

---

## 4. Authentication and authorisation

Three identity types share one API:

- **`DeserializeUser`** — restaurant staff working in the CRM.
- **`DeserializeAccount`** — end customers ordering through the app, website or Mini App.
- **`DeserializeCourier`** — the courier application.

Tokens are RS256-signed and always carry a `tenant` claim, which is verified against the subdomain
of the request. A token minted for one tenant is worthless against another.

**Key rotation.** Replacing the signing pair in one step would invalidate every session across the
platform simultaneously — every Mini App, every CRM tab, every POS terminal, every integration. The
API therefore signs with the new private key while verifying against both the current and the
previous public key. The window lasts exactly as long as the longest-lived refresh token, and no
longer: while it is open, a compromised old key still verifies, so the window is treated as a
liability to close rather than a setting to leave on.

**Authorisation** is Casbin-based RBAC. CRM modules are declared in the migration layer; roles are
data, not code, so a client can define their own without a deploy.

---

## 5. Real-time

CRM operators must see a new order the moment it lands, not on the next poll. Delivery is
Server-Sent Events through an in-process hub, keyed by tenant
([`backend/pkg/sse/hub.go`](backend/pkg/sse/hub.go)).

The hub is deliberately simple. The API runs as a single instance, so there is no need for a Redis
fan-out bus; adding one would be infrastructure carried for a problem we do not have. Each client
connection has a small bounded buffer, and when an operator's network cannot keep up, events are
**dropped rather than queued** — a stale backlog is worse than a gap for a live order board, and an
unbounded buffer is how one slow client takes down a process.

---

## 6. The API contract

The public API is consumed by nine independent client types: the website, the Telegram Mini App,
iOS and Android applications, the CRM, POS terminals, the courier app, self-service kiosks, and
aggregator integrations (Yandex Eats, Yandex Delivery, Uzum, Wolt) plus four payment providers'
webhooks.

Most of these cannot be redeployed on our schedule. A POS terminal in a restaurant updates when that
restaurant allows it; a payment provider's webhook signature is fixed on their side; a customer may
be running a months-old build of the mobile app.

The contract is therefore **frozen**: URLs, HTTP methods, status codes, field names and field types
do not change. The only permitted evolution is adding optional fields that old clients can ignore.
Anything that cannot be expressed that way becomes a new endpoint rather than a modified one.

This is enforced in review. The repository ships a set of agents used during development, one of
which — `api-contract-guard` — checks a proposed change against every known consumer and blocks
breaking edits; others cover migration safety, integration impact and RU/UZ/EN localisation parity.

See [`api/PUBLIC_API.md`](api/PUBLIC_API.md) for the contract itself.

---

## 7. Data conventions

- **Soft delete is manual** — `is_deleted` and `is_active` boolean columns rather than GORM's
  `DeletedAt`. Introducing `DeletedAt` into existing models now would silently change the semantics
  of every query already written against them.
- **Table names are singular and frozen.** Renaming a table or column would need to succeed
  simultaneously across a thousand independent databases; it is not a supported operation.
- **Safe migrations only** — adding a column, a table or an index. Anything else requires an explicit
  multi-step plan.
- **Tenant settings** live in a `settings` key/value table, read through a 5-minute TTL cache. Keys
  are Go constants, never string literals at the call site.
- **Time is `Asia/Tashkent`** everywhere — server, cron and both front ends.
- **Content is trilingual** — `name_ru` / `name_uz` / `name_en` on entities, i18n keys on the front
  ends. Translation files are a shared resource edited by several people at once, so they are only
  ever patched in place, never regenerated wholesale.

---

## 8. Observability

- Structured logging via zerolog, with the tenant on every record
  ([`backend/pkg/logger/`](backend/pkg/logger)). Application and error streams are separate files:
  an expected business outcome (a customer cancelled, an aggregator stop-listed an item) is
  information, and putting it in the error log made the error log useless for monitoring.
- Connection-pool watch with early warning to an operations channel before PostgreSQL's
  `max_connections` is reached — the constraint from §3 is monitored, not just designed around.
- Health probes, with the detailed variant gated behind a token and declared before middleware so a
  probe does not drag tenant resolution behind it.
- OpenTelemetry tracing on the GORM layer.

---

## 9. Deployment

nginx terminates TLS for `*.zoomda.uz` and for each branded customer domain, and routes to the API,
the Mini App, the CRM and the two bot services. Processes are managed by pm2 and cron.
The super-admin panel runs as a separate binary on its own port behind a `/admin/v1` prefix, with a
Content-Security-Policy that forbids any external origin — no CDN, no third-party fonts, no external
scripts — verified in CI.

---

## 10. Front end

Four client applications share the same API: the Telegram Mini App, the customer mobile apps, the
CRM used by restaurant staff, and the super-admin panel.

The **Mini App** is the one published in this repository. Three of its decisions are worth naming:

- **State is split by kind, not by feature.** Server data lives in TanStack Query; UI and session
  state lives in Zustand; there is one React context, for the tenant's bootstrap payload. Adding a
  new context for anything else is explicitly discouraged — the boundary is what keeps re-renders
  predictable.
- **The layout is split into effects and shell.** `PublicLayoutEffects` holds every subscription and
  renders `null`; `PublicLayoutShell` renders the DOM. Merging them back is what the codebase's rules
  forbid, because it reintroduced the re-render storm the split was made to remove.
- **`localStorage` keys are frozen.** The persisted Zustand stores use short opaque keys, and
  renaming one would silently sign every existing user out of their session and empty their basket.

Domain types in `mini-app/src/types/` are the typed mirror of the API contract described in §6.
Removing or renaming a field there is a contract change, not a refactor.
