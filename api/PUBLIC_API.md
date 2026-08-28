# Zoomda Public API

The contract consumed by every customer-facing client: the website, the Telegram Mini App, the iOS
and Android applications, and self-service kiosks.

**Base URL** — `https://<tenant>.zoomda.uz/backend/api/` (or the tenant's own branded domain).
The subdomain selects the tenant; there is no tenant parameter in any request body.

**Stability** — this contract is frozen. URLs, methods, status codes, field names and field types do
not change; the only permitted evolution is adding optional fields. See
[ARCHITECTURE.md §6](../ARCHITECTURE.md#6-the-api-contract) for why.

**Conventions**

- Every path ends with a trailing slash. Clients depend on this.
- Responses are always JSON, including errors: `{"status": ..., "message": ...}`.
- Amounts are in UZS, as integers. No minor units.
- Timestamps are `Asia/Tashkent`.
- Localised entity fields are triples: `name_ru`, `name_uz`, `name_en`.
- Authenticated requests carry `Authorization: Bearer <access token>`. Tokens are RS256-signed and
  carry a `tenant` claim that is verified against the request's subdomain.

---

## Public endpoints

No authentication required.

### Authentication

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/send-code/` | Send an SMS confirmation code. Rate-limited per phone and per IP; protected by reCAPTCHA. |
| `POST` | `/check-code/` | Verify a confirmation code. |
| `POST` | `/auth/` | Sign in, returns an access/refresh token pair. |
| `POST` | `/register/` | Register a customer account. |
| `POST` | `/register-mini-app/` | Register from inside Telegram, using verified `initData`. |
| `POST` | `/refresh/` | Exchange a refresh token for a new access token. |
| `POST` | `/socials/auth/` | Sign in via a social identity provider. |
| `GET` | `/get-by-chat/:chatId/` | Resolve an account by Telegram chat id. |

### Catalogue

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/get-data/` | Tenant bootstrap: branding, colours, order types, payment methods, working hours, feature flags. The first call every client makes. |
| `GET` | `/get-web-data/` | The same for the website, with web-specific fields. |
| `GET` | `/get-menu/` | Full menu: categories, products, modifiers, sizes, prices. |
| `GET` | `/get-product/` · `/get-product/:id/` · `/get-product/url/:url/` | A single product, by query, id, or SEO slug. |
| `GET` | `/get-stop-list/` | Items currently unavailable. Cached with a 20-second TTL and invalidated on write. |
| `GET` | `/get-qr-menus/` · `/get-qr-menu/:id` | QR menus for in-venue table ordering. |

### Content

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/get-page/` | A static content page. |
| `GET` | `/get-news/` · `/get-news/url/` | News and promotions. |
| `GET` | `/get-notifications/` | Notifications addressed to the client. |
| `GET` | `/get-table-details/` | Table context for QR ordering. |
| `GET` | `/vacancies/` | Open positions at the venue. |
| `POST` | `/application/` | Submit a job application. |
| `POST` | `/bot-complaint/` | Complaint intake from the feedback bot. |

### Checkout

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/get-available-terminal/` | Which branch can serve this address or pickup point, given working hours and delivery zones. |
| `GET` | `/get-address/` | Reverse geocoding and address suggestion. |
| `POST` | `/checkout/` | Price the basket: delivery cost by zone, discounts, promo codes, loyalty burn, total. Does **not** create an order. |
| `POST` | `/kiosk/order/` | Create an order from a self-service kiosk. |
| `GET` | `/kiosk/order/status/` | Poll kiosk order status. |
| `PUT` | `/kiosk/order/paid/:id/` | Mark a kiosk order paid. |

`checkout` and `create-order` are deliberately separate. Pricing is re-evaluated server-side on every
basket change — a client is never trusted with a total — and the order is only created once the
customer commits.

---

## Authenticated endpoints

Require a valid customer access token.

### Account

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/get-me/` | Current account. |
| `PUT` | `/update-personal-data/` | Update profile. |
| `GET` | `/get-balance/` | Loyalty wallet balance. |
| `POST` | `/deactivate/` | Account deletion request. |
| `POST` | `/send-push-token/` | Register an FCM device token. |
| `POST` | `/send-push-feedback/` | Report push delivery/interaction, used for campaign analytics. |

### Orders

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/create-order/` | Create a delivery or pickup order. |
| `GET` | `/orders/:id/` | Order detail. |
| `POST` | `/orders/:id/cancel/` | Cancel, subject to the current status. |
| `GET` | `/get-orders/active/` | Orders in progress. |
| `GET` | `/get-orders/finished/` | Order history. |
| `POST` | `/create-table-order/` | Order placed at a table via QR. |
| `POST` | `/call-weiter/` | Call a waiter from the table. |

### Addresses

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/get-addresses/` | Saved addresses. |
| `POST` | `/address/` | Add. |
| `PUT` | `/address/:id/` | Update. |
| `DELETE` | `/address/:id/` | Remove. |

---

## Not documented here

The CRM API (`/v1/*`, ~50 controllers for staff), the super-admin panel API (`/admin/v1/*`), and the
inbound webhooks for payment providers (Payme, Click, Uzum, Rahmat), POS systems (iiko, r_keeper) and
aggregators (Yandex, Wolt, Uzum) are outside the scope of this repository. Their signature
verification schemes are security-relevant and are not published.
