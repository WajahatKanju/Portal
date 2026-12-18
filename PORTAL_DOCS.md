# The Unified Portal: Developer Handbook

Updated: 2026-12-10
Workspace: `/data/projects/pos`
Production target: `portal.wajahatkanju.com`

---

## Contents

1. Start here
2. What the product does
3. How to read status marks
4. Architecture and bounded contexts
5. Glossary
6. Repositories and layout
7. Running the system
8. Current status
9. Flows and contracts
10. Data model
11. Code map
12. Known defects
13. Work queue (task cards)
14. Testing
15. Deployment
16. Working rules
17. Open questions
18. Corrections to the previous document

---

## 1. Start here

If you are new, do this:

1. Read sections 2, 4 and 8.
2. Run the mock stack (section 7).
3. Take **Task 1** in section 13. Everything about live sales depends on it.

The single most important fact: **sales made on a linked POS probably do not reach Portal yet.** The POS sends them to one pipeline and Portal reads from another. Details are in section 9.4.

You will need access to the other repositories (`sync`, `platform`, desktop POS) for several tasks. This handbook does not replace their source.

---

## 2. What the product does

A shop owner:

1. Signs in to Portal with phone, password and optionally an authenticator code (TOTP).
2. Creates a shop.
3. Generates a claim code for that shop.
4. Pastes the code into the C++ POS, which receives its own API key.
5. Sells at the till.
6. Watches sales, stock and WhatsApp messages live in Portal.

Steps 1 to 4 are built to varying degrees of confirmation. Step 6 depends on a gap in step 5.

---

## 3. How to read status marks

| Mark        | Meaning                                          |
| ----------- | ------------------------------------------------ |
| **Code**    | Confirmed by reading the source. Not executed.   |
| **Listed**  | The file or route exists. Contents not reviewed. |
| **Claimed** | From the previous document. Not rechecked.       |
| **Open**    | Missing, broken or unknown.                      |

No tests were run while writing this handbook. Do not treat **Code** as "tested".

---

## 4. Architecture and bounded contexts

```
                 browser
                    |
                    v
            +---------------+
            | Edge (Caddy)  |
            +---------------+
             |     |     |  \
             v     v     v   v
           IAM Platform Sync Portal
                         ^
                         |
                      C++ POS
```

The POS also calls Platform through the edge to link itself.

| Context  | Owns                                                                | Publishes to others               |
| -------- | ------------------------------------------------------------------- | --------------------------------- |
| IAM      | Owners, tenants, passwords, TOTP, sessions                          | Sign-in and session               |
| Platform | Shops, installations, claim codes, monitor access, PINs             | Shop and linking API              |
| Sync     | Device event streams, shop feed, read models, notification handoffs | Monitor contract, ingest contract |
| POS      | Orders, sales and stock at the till                                 | Events to Sync                    |
| Portal   | Presentation only                                                   | Nothing                           |

### Boundary rules

- Portal never reads another context's database.
- Portal never holds a Sync admin key or a device API key.
- Portal adds no ownership rule of its own for live data. Sync asks Platform.
- UI code reaches Sync's storefront API only through `gateway.ts` (the anti-corruption layer).
- Each service stays the single authority for its own data.

### Linking saga

```
Owner signs in (IAM)
  -> creates shop (Platform)
  -> issues claim code (Platform)
  -> POS redeems code (Platform)
  -> POS claims installation, receives API key
  -> POS publishes events (Sync)
  -> Owner watches (Sync monitor, authorized by Platform)
```

| Step fails                             | What happens today                          |
| -------------------------------------- | ------------------------------------------- |
| Claim code expired (410)               | POS clears progress and asks for a new code |
| POS offline during redeem or claim     | Progress is kept; owner presses Link again  |
| Claim returns 409, 429 or 5xx          | Progress is kept; owner presses Link again  |
| POS offline during a sale              | Event is queued, retried every 60 seconds   |
| Server rejects a sale batch (400, 422) | Batch is deleted (defect D2)                |

---

## 5. Glossary

| Term         | Meaning                                                                   |
| ------------ | ------------------------------------------------------------------------- |
| Tenant       | The owner's account; holds one or more shops                              |
| Shop         | One storefront or till location belonging to a tenant                     |
| Installation | One linked POS computer                                                   |
| Claim code   | Short-lived code (about 5 minutes) used to link a POS                     |
| Host secret  | Random secret the POS creates to prove it started the link                |
| Stream       | A named, ordered sequence of events                                       |
| Shop feed    | Sync's pipeline behind the live monitor: `stock`, `sales`, `notification` |
| Generation   | Identifies one authoritative history of a stream                          |
| Position     | An event's sequence number in a stream                                    |
| Projection   | Turning stored events into read tables                                    |
| Handoff      | A WhatsApp message waiting for, or sent to, the messaging service         |
| Minor units  | Money as an integer, for example paisa                                    |

---

## 6. Repositories and layout

| Repo                      | Path                        | Remote                                     | Branch | Commit (Claimed) |
| ------------------------- | --------------------------- | ------------------------------------------ | ------ | ---------------- |
| Sync (Go, Postgres)       | `/data/projects/pos/server/sync`     | `git@github.com:WajahatKanju/sync.git`     | main   | 75486d0          |
| Platform (Go)             | `/data/projects/pos/server/platform` | `git@github.com:WajahatKanju/platform.git` | dev    | c78249a          |
| Portal (SvelteKit 5)      | `/data/projects/pos/server/portal`   | `git@github.com:WajahatKanju/Portal.git`   | main   | 661667a          |
| Desktop POS (C++/Qt, QML) | `/data/projects/pos/desktop`         | none                                       | dev    | 87da165          |

The desktop repository has no remote. Back it up before large changes.

### Portal routes (Listed)

```
src/routes/
  +layout.server.ts, +layout.svelte, +page.svelte
  portal.css, motion.css, polish.css
  login/+page.svelte
  create-storefront/        +page.server.ts, +page.svelte, tests
  shops/                    +page.server.ts, +page.svelte, test
  shops/[id]/               +page.server.ts, +page.svelte, test
  shops/[id]/link/          +page.server.ts, +page.svelte
  dashboard/                +server.ts, server.test.ts
  dashboard/[shopId]/       +page.svelte, test
  api/shops/[id]/           data, orders, orders/[orderId], inventory,
                            staff, staff/[staffId], staff/[staffId]/reset-pin, summary
  dev/backend/              +page.server.ts, +page.svelte  (local data console)
```

---

## 7. Running the system

### Portal with mocks (best for UI work)

```bash
cd /data/projects/pos/server/portal
npm install
npm run dev
```

| Service               | Port |
| --------------------- | ---- |
| Portal                | 5173 |
| Mock Sync             | 8081 |
| Mock IAM and Platform | 8082 |

Mock owners (development only, Claimed):

| Phone         | Password      | TOTP   |
| ------------- | ------------- | ------ |
| +923001234567 | correct-horse | none   |
| +923451234567 | correct-horse | 123456 |

Live data needs an MFA session when access is refused for a password-only one, so use the TOTP owner for monitor work.

### Full stack

```bash
cd /data/projects/pos/server/portal
npm run dev:stack
```

| Service              | Port |
| -------------------- | ---- |
| Edge (open this one) | 8090 |
| IAM                  | 8084 |
| Messaging            | 8083 |
| Platform             | 8085 |
| Sync                 | 8081 |
| Portal               | 5173 |

The monitor WebSocket uses the page's own origin, so test live data through the edge at `http://localhost:8090`.

### Desktop POS

```bash
cd /data/projects/pos/desktop/build
gmake -j$(nproc) pos_app
```

### Configuration

| Name                            | Where         | Purpose               |
| ------------------------------- | ------------- | --------------------- |
| `EDGE_URL`                      | Portal server | Address of the edge   |
| `PUBLIC_SYNC_URL`               | Portal client | Sync storefront API   |
| `terminal/shop/portal_url`      | POS settings  | Edge used for linking |
| `terminal/shop/portal_sync_url` | POS settings  | Sync base URL         |
| `terminal/shop/portal_api_key`  | POS settings  | Device key            |
| `terminal/shop/portal_shop_id`  | POS settings  | Linked shop           |
| `terminal/shop/portal_pending`  | POS settings  | Unsent sale queue     |

---

### 7.3 Mock mode (dev only)

When `IAM_MOCK_URL` is set (`npm run dev:mock` / `npm run dev:full`), the portal talks to in-memory fakes instead of real services. The dev tools button (🛠, loopback host only) exposes mock controls: seed a shop, toggle sync health, link/unlink the POS, reset the mock, clear saved shops.

Mock features that are fully functional:

- **TOTP enrolment** (`/account`): `startTotp` returns a fake `otpauth://` URI; the page renders a scannable QR code (client-side only, nothing sent anywhere). `confirmTotp` accepts any 6-digit code and upgrades the session to MFA. A banner at the top of the page reads "Mock preview — this is a local stand-in, not the live server."
- **WhatsApp** (`/account`): status, pairing (fake QR), enable/disable, unlink all work against the mock. Pairing QR is a base64 placeholder; scan it from WhatsApp → Linked devices → Link a device in the mock flow.
- **WhatsApp message queue** (`/account`): after linking, the mock shows queued/sent/delivered messages for the shop's main shop. Each sale pushed through `__mock/sale` enqueues an `order_confirmation` message. Buttons let you mark a queued message as sent/delivered/failed to preview delivery states.
- **Mock controls** (`__mock/*`): `reset`, `health` (up/down), `link` (linked/unlinked), `enqueue` (push a test message), `messages/{shopId}` (list queue), `messages/{shopId}/advance/{eventId}/{status}` (advance a message).

Nothing in mock mode writes to real databases, sends real WhatsApp messages, or touches production data. The banner and card labels make it clear this is a preview.

---

## 8. Current status

### Authentication

| Item                                       | Status  |
| ------------------------------------------ | ------- |
| Phone, password, TOTP flow                 | Claimed |
| Route guards, session hooks, safe redirect | Claimed |
| Mock IAM                                   | Claimed |

### Shops and claim codes

| Item                                                                       | Status                   |
| -------------------------------------------------------------------------- | ------------------------ |
| Shop list, detail and link routes                                          | Listed                   |
| Shop creation through Platform with idempotency key                        | Claimed                  |
| Claim code issue                                                           | Claimed                  |
| Sync storefront create and status (`POST /v1/shops`, `GET /v1/shops/{id}`) | Code (routes registered) |

### POS linking

| Item                                 | Status  |
| ------------------------------------ | ------- |
| Redeem and claim                     | Code    |
| Resume after crash or offline        | Code    |
| Sale queue (max 5000, batches of 20) | Code    |
| Deterministic event ID per order     | Code    |
| QML screens                          | Claimed |

### Live data

| Item                                     | Status                              |
| ---------------------------------------- | ----------------------------------- |
| Feed ingest, projection, reset, snapshot | Code                                |
| Monitor authorization                    | Code                                |
| `monitor.ts` and `monitor-access.ts`     | Code                                |
| `MonitorPanel.svelte`                    | Code; mounted on `/shops/[id]` (shop detail page) |
| WhatsApp history in snapshot             | Code                                |
| WhatsApp history in Portal UI            | Code (queued / sent / delivered only) |
| POS sales in the feed                    | **Open**                            |

### Code quality

| Item                      | Status  |
| ------------------------- | ------- |
| `npm run check` (svelte)  | Pass (0 errors) |
| `npm run test` (vitest)   | Pass (431/431) |
| `npm run build` (vite)    | Pass (production bundle) |

### Remaining

| Item                                  | Status |
| ------------------------------------- | ------ |
| PIN reset                             | Open   |
| Production deploy                     | Open   |
| End-to-end test against real services | Open   |

---

## 9. Flows and contracts

### 9.1 Portal to Platform (Claimed)

These use the owner's session cookie, forwarded by the server.

| Method and path                                | Purpose                 |
| ---------------------------------------------- | ----------------------- |
| `POST /v1/sign-in`                             | IAM sign in             |
| `GET /pos/v1/tenant-by-phone?phone=`           | Resolve phone to tenant |
| `GET /v1/tenants/{id}`                         | Tenant and its shops    |
| `POST /v1/shops`                               | Create shop             |
| `POST /v1/shops/{id}/installation-claim-codes` | Issue claim code        |

The previous document also listed `GET /v1/shops`, `POST /v1/shops/{id}/link` and `POST /v1/shops/{id}/reset-pin`. Confirm they exist before using them.

### 9.2 POS linking (Code)

No browser cookie is involved.

**Step A: redeem**

```
POST {portal}/v1/installations/redeem-claim-code
{ "claim_code": "...", "request_secret": "..." }
```

The POS reads `installation_id`, `shop_id`, and `shop_name` or `name`.

**Step B: claim**

```
POST {portal}/v1/installations/{installation_id}/claim
Idempotency-Key: <uuid>
{ "request_secret": "..." }
```

The POS reads `api_key`. It is delivered once and written to disk immediately.

The code accepts replies wrapped in `data` or unwrapped.

| Status        | Redeem                     | Claim             |
| ------------- | -------------------------- | ----------------- |
| No network    | keep progress              | keep progress     |
| 400, 403, 404 | discard                    | discard           |
| 409           | discard ("already linked") | keep progress     |
| 410           | discard (expired)          | discard (expired) |
| 429, 5xx      | keep progress              | keep progress     |

### 9.3 Sale push from the POS (Code)

```
POST {sync}/v1/sync/push
X-API-Key: <device key>

{
  "stream": "ordering",
  "events": [
    {
      "event_id": "<uuid v5 of shop|session|order>",
      "event_type": "sale.completed",
      "payload": {
        "shop_id": "...",
        "order_id": "...",
        "session_id": "...",
        "total_minor": 12500,
        "currency": "PKR",
        "occurred_at": "2026-12-10T15:00:00.000Z"
      }
    }
  ]
}
```

Values are illustrative; the structure is from `PortalLink.cpp`. Whether the server accepts exactly this shape is **Open** (the push handler was not read).

### 9.4 The sales gap

```
POS --HTTP push, stream "ordering"--> device event store      (ends here?)

??? --WebSocket ingest, stream "sales"--> shop_feed_events
                                            -> shop_monitor_sales
                                               -> monitor snapshot -> Portal
```

Evidence:

- The shop feed accepts only `stock`, `sales`, `notification`.
- All SQL touching `shop_feed_events` is in `shop_feed.go`, and inserts happen in `Ingest`.
- `Ingest` is called from the WebSocket handler `handleShopIngest`.
- Searches for `"ordering"`, `"sales"` and `sale.completed` showed no translation between them.

Not yet checked: the push handler, and any other publisher in the POS code.

### 9.5 Shop feed ingest (Code)

- Handler: `handleShopIngest`, subprotocol capability `durable-ingest`.
- Route path: **Open** (see `server.go`).
- Header: `X-API-Key`. The frame scope must match the key's tenant and shop.
- Client frames: `batch` and `reset`.
- Server frames: `ack`, `resume`, `reset`.
- Idle connections are re-authorized at least every 15 seconds.

Rules:

1. The next new event must be at position `accepted + 1`.
2. Resending an identical event is harmless.
3. Reusing a position with different content is a conflict.
4. One installation owns each stream.
5. A new installation can take over once the old one is revoked.
6. A reset deletes that stream's events and its stock or sales read model.
7. Projection runs separately, up to 100 events at a time.

Batch and event payload formats: **Open** (see `application/shopfeed/feed.go`).

### 9.6 Live monitor (Code)

**Scope check**

```
GET /v1/sync/monitor/scope?shop={id}
-> { tenant, shop, stream }   (inside "data")
```

| Result                         | Portal state  |
| ------------------------------ | ------------- |
| 401                            | `signed_out`  |
| 403 with password-only session | `needs_mfa`   |
| 403 otherwise                  | `denied`      |
| Other errors or bad body       | `unavailable` |

**Socket**

- Path: `/v1/sync/monitor/ws?shop={id}`
- Subprotocol: `pos.terminal.v1`
- Every frame has `version: 1` and `type`.
- Client sends `hello`, `subscribe`, `ack`.
- Server sends `welcome`, `snapshot`, `reset`.
- Close code 1008 is final; other closes retry with backoff (1s up to 20s).

**Snapshot fields read by Portal**

| Wire field                                                    | Portal field                                   |
| ------------------------------------------------------------- | ---------------------------------------------- |
| `status`                                                      | `status`: `live`, `catching-up`, `last-synced` |
| `recent_sales[].order_id`                                     | `orderId`                                      |
| `recent_sales[].currency`                                     | `currency`                                     |
| `recent_sales[].total_minor` (string)                         | `totalMinor`                                   |
| `recent_sales[].occurred_at` (not in confirmed contract)      | `occurredAt`                                   |
| `stock[].sku`, `location`, `on_hand`, `reserved`, `available` | same, camelCase                                |
| `sales_totals_minor`                                          | `totalsMinor`                                  |
| `last_seen_at`, `as_of`                                       | `lastSeenAt`, `asOf`                           |
| `recent_notifications[].event_id`, `order_id`, `kind`, `status`, `recipient_hint`, `dispatched_at`, `expires_at` | `recentNotifications[].eventId`, `orderId`, `kind`, `status`, `recipientHint`, `dispatchedAt`, `expiresAt` |

Limits: 50 sales, 250 stock rows, 20 notifications. Totals cover all stored sales, not only today, so label them correctly in the UI.

Sync forwards only a `Bearer` token or the `__Host-iam-session` cookie to Platform.

### 9.7 WhatsApp notifications (Code)

1. A `notification` stream event becomes a row in `shop_notification_handoffs`.
2. Sync sends it to the messaging service (`POST /v1/shop-notifications`).
3. Status is polled with `GET /v1/shop-notifications/{jobID}`.
4. The newest 20 appear in the monitor snapshot.

Kinds referenced in code include `order_confirmation`, `ready_for_pickup`, `fulfilled` and `cancelled`. A later cancellation supersedes pending messages for the same order.

Snapshot JSON field names are confirmed: `event_id`, `order_id`, `kind`, `status`, `recipient_hint`, `dispatched_at`, `expires_at` (see `application/shopfeed/notification.go`). Portal renders only `queued`, `sent` and `delivered`, and shows the masked `recipient_hint` only — never the message text or the full number.

### 9.8 Admin routes (Code, not for Portal)

`/v1/admin/enroll`, `/v1/admin/enrollment/metrics`, `/v1/admin/enrollment/recover`, `/v1/admin/revoke`, and `/v1/admin/shop-notifications` (list, audit, retry). All need the admin key.

### 9.9 Portal data API (local, for UI work)

The portal projects Sync's monitor snapshot into the shapes the owner UI needs. An order **is** the sale Sync already carries (`order_id` is the key); stock and staff come from the same snapshot / management route.

| Route | Purpose |
| --- | --- |
| `GET /api/shops/{id}/data` | status, orders, inventory, totals, notifications, freshness |
| `GET /api/shops/{id}/orders?status=&limit=` | recent orders, newest first |
| `GET /api/shops/{id}/orders/{orderId}` | one order with line items when sent |
| `GET /api/shops/{id}/inventory` | stock rows + sales summary |
| `POST /api/shops/{id}/inventory` | `{ "sku": "...", "delta": 5 }` or `{ "set": 20 }` |
| `GET /api/shops/{id}/staff` | staff for the shop |
| `PATCH /api/shops/{id}/staff/{staffId}` | `{ "active": true\|false }` |
| `POST /api/shops/{id}/staff/{staffId}/reset-pin` | clear the POS PIN |
| `GET /api/shops/{id}/summary` | totals, order count, low-stock count, freshness |

Production limits: Sync's confirmed sale contract has only `order_id`, `currency`, `total_minor`. Optional presentation fields (`customer`, `payment_method`, `status`, `lines`, stock `name`) pass through when a producer sends them and are omitted otherwise. The management routes live under `/pos/v1/portal/shops/{id}/...`; today only the local mock implements them. A deployment without them answers 404/405/501 and the portal reports `not_available` (the UI can hide those controls), never a fake success.

Local seed data is created per shop on first read (six orders with line items, seven stock rows, three staff). Mock controls: `POST /__mock/sale`, `POST /__mock/stock/adjust`, `POST /__mock/staff/reset-pin`. Open `/dev/backend` while `npm run dev:full` runs to read every endpoint and exercise each write from the browser. It needs an MFA session; use `+923451234567` / `correct-horse` / `123456`.

---

## 10. Data model (Sync)

Columns below are those seen in queries. The migrations are the authority: `0003_shop_feed.sql`, `0004_shop_notification_dispatch.sql`, `0008_shop_notification_recent.sql`.

| Table                        | Columns seen                                                                                                                                  | Role                      |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `shop_feed_streams`          | tenant_id, shop_id, stream, installation_id, generation, ingested, projected, reported_head, last_seen_at                                     | One checkpoint per stream |
| `shop_feed_events`           | tenant_id, shop_id, stream, position, event_id, occurred_at, fingerprint, payload                                                             | Accepted events           |
| `shop_monitor_sales`         | tenant_id, shop_id, order_id, occurred_at, payload                                                                                            | Sales read model          |
| `shop_monitor_stock`         | tenant_id, shop_id, sku, location, occurred_at, payload                                                                                       | Stock read model          |
| `shop_notification_handoffs` | tenant_id, shop_id, event_id, position, order_id, kind, state, expires_at, dispatched_at, job_id, attempts, next_attempt, last_error, payload | Message delivery          |
| `sync_credentials`           | installation_id, tenant_id, shop_id, status                                                                                                   | Device keys               |

Portal has no claim code table. Claim codes belong to Platform.

---

## 11. Code map

### Portal

| File                              | Responsibility                                 | Status  |
| --------------------------------- | ---------------------------------------------- | ------- |
| `src/lib/shop/monitor.ts`         | Socket client, snapshot parser, money format   | Code    |
| `src/lib/shop/monitor-access.ts`  | Server-side permission check                   | Code    |
| `src/lib/shop/portal-data.ts`     | Snapshot → orders / inventory / totals         | Code    |
| `src/lib/shop/snapshot-server.ts` | One-shot server snapshot read over the edge    | Code    |
| `src/lib/shop/server-access.ts`   | Shared API auth + JSON responses               | Code    |
| `src/lib/shop/management.ts`      | Staff and stock writes                         | Code    |
| `src/lib/shop/gateway.ts`         | Anti-corruption layer over Sync storefront API | Code    |
| `src/lib/ui/MonitorPanel.svelte`  | Live panel                                     | Listed  |
| `src/lib/shop/domain.ts`          | Pure shop rules                                | Claimed |
| `src/lib/shop/create.ts`          | Create shop through Platform                   | Claimed |
| `src/lib/shop/claim.ts`           | Issue claim code                               | Claimed |
| `src/lib/shop/list.ts`            | Load and sort shops                            | Claimed |
| `src/lib/shop/registry.ts`        | Shops saved in the browser                     | Claimed |
| `src/lib/sync-client.ts`          | Sync HTTP client                               | Claimed |
| `src/lib/iam/*`                   | IAM and Platform clients, edge config          | Claimed |
| `src/lib/auth/*`                  | Sign-in UI, guards, phone formatting           | Claimed |
| `src/hooks.server.ts`             | Attach owner, guard, mark private              | Claimed |
| `dev/mock-iam/`, `dev/mock-sync/` | Local mocks                                    | Claimed |
| `deploy/Caddyfile.edge`           | Edge configuration                             | Claimed |

### Sync

| File                                                             | Responsibility                      | Status |
| ---------------------------------------------------------------- | ----------------------------------- | ------ |
| `infrastructure/transport/https/server.go`                       | Route registration                  | Listed |
| `infrastructure/transport/https/shop_feed.go`                    | Ingest and monitor handlers         | Code   |
| `infrastructure/transport/https/storefront.go`                   | Storefront routes                   | Listed |
| `infrastructure/persistence/postgres/shop_feed.go`               | Ingest, projection, reset, snapshot | Code   |
| `infrastructure/persistence/postgres/shop_feed_notifications.go` | Recent messages                     | Code   |
| `infrastructure/persistence/postgres/shop_notifications.go`      | Delivery state                      | Listed |
| `application/shopfeed/feed.go`                                   | Streams, batch decoding, types      | Listed |
| `application/shopnotify/messaging.go`                            | Messaging client                    | Listed |

### Desktop

| File                                                 | Responsibility          | Status        |
| ---------------------------------------------------- | ----------------------- | ------------- |
| `src/application/PortalLink.cpp`, `.h`               | Linking and sale queue  | Code (`.cpp`) |
| `src/application/PortalClaim.h`                      | Code and secret helpers | Listed        |
| `src/presentation/viewmodel/CheckoutViewModel.cpp`   | Calls `enqueueSale()`   | Claimed       |
| `src/presentation/qml/LinkStorefront.qml`            | Link screen             | Claimed       |
| `src/presentation/qml/screens/LinkStorefrontTab.qml` | Settings tab            | Claimed       |
| `cmake/Libraries.cmake`                              | Builds `PortalLink.cpp` | Claimed       |

---

## 12. Known defects

| ID  | Defect                                                                      | Severity                             |
| --- | --------------------------------------------------------------------------- | ------------------------------------ |
| D0  | POS sales do not appear to reach the shop feed                              | Blocks the product                   |
| D1  | Default Sync URL is plain HTTP on an IP address                             | Security                             |
| D2  | A 400 or 422 deletes up to 20 sales                                         | Data loss                            |
| D3  | `lookup()` shows "linked" without an API key                                | Misleading; sales never send         |
| D4  | `unlink()` keeps queued sales, which are later sent with the new shop's key | Data integrity                       |
| D5  | Portal ignores WhatsApp history                             | Fixed                      |
| D6  | Two competing shop pages                                                    | Confusion                            |
| D7  | POS sends `total_minor` as a number; Portal accepts only a string           | Risk if the feed reuses this payload |

---

## 13. Work queue

Take tasks in order. Write a failing test before each fix.

### Task 1: Confirm and close the sales gap (D0, D7)

**Investigate**

```bash
cd /data/projects/pos/server/sync
cat application/shopfeed/feed.go
cat infrastructure/transport/https/server.go
grep -rl 'func (s \*Server) handlePush' . | xargs cat
grep -rnE '\.Ingest\(|handleShopIngest' --include='*.go' . | grep -v _test
grep -rnE 'durable-ingest|wsprotocol\.Ingest' /data/projects/pos --include='*.go' --include='*.cpp' --include='*.h'
```

**Decide**

| Option                                     | For                                    | Against                                            |
| ------------------------------------------ | -------------------------------------- | -------------------------------------------------- |
| A. POS publishes to the `sales` feed       | Uses the contract Sync already defines | POS must track position, generation and reconnects |
| B. Sync translates `ordering` into `sales` | Little POS change                      | Couples two contexts inside Sync                   |

If a publisher already exists in the POS code, use it and drop both options.

**Done when**

- A sale on a linked POS appears in the monitor.
- Resending it does not duplicate it.
- A sale made offline appears after reconnecting.

### Task 2: Stop losing rejected sales (D2)

File: `src/application/PortalLink.cpp`

Add beside the other keys:

```cpp
constexpr auto kRejected = "terminal/shop/portal_rejected";
```

In `flush()`, **before**:

```cpp
        if (!drop) return;
        QJsonArray rest;
```

**After**:

```cpp
        if (!drop) return;
        if (status == 400 || status == 422) {
            QSettings s;
            auto rejected = QJsonDocument::fromJson(s.value(kRejected).toByteArray()).array();
            for (const auto &e : std::as_const(m_pending))
                if (ids.contains(e.toObject().value("event_id").toString())) rejected.append(e);
            s.setValue(kRejected, QJsonDocument(rejected).toJson(QJsonDocument::Compact));
        }
        QJsonArray rest;
```

**Done when:** a rejected batch is removed from the queue but kept under `portal_rejected`.

### Task 3: Never send one shop's sales with another's key (D4)

In `flush()`, **before**:

```cpp
    for (int i = 0; i < m_pending.size() && i < kBatch; ++i) {
        batch.append(m_pending.at(i));
        ids.insert(m_pending.at(i).toObject().value("event_id").toString());
    }
```

**After**:

```cpp
    const QString shop = shopId();
    for (int i = 0; i < m_pending.size() && batch.size() < kBatch; ++i) {
        const auto event = m_pending.at(i).toObject();
        if (event.value("payload").toObject().value("shop_id").toString() != shop) continue;
        batch.append(event);
        ids.insert(event.value("event_id").toString());
    }
    if (batch.isEmpty()) return;
```

**Done when:** after relinking to shop B, queued sales for shop A stay queued and are not sent.

### Task 4: Remove the false "linked" path (D3, D6)

```bash
grep -rn 'portalLink\.' /data/projects/pos/desktop/src/presentation/qml
grep -rn '/dashboard' /data/projects/pos/server/portal/src
grep -rn 'MonitorPanel' /data/projects/pos/server/portal/src
```

- Make claim codes the only way to link.
- Remove `lookup()` once no screen calls it.
- Keep `/shops/[id]`; redirect `/dashboard/[shopId]` to it.
- Make sure `/shops/[id]` mounts the monitor panel.

**Done when:** no screen asks for a Shop ID, and "POS linked" always means a key exists.

### Task 5: Use HTTPS (D1)

First check:

```bash
curl https://sync.wajahatkanju.com/healthz
```

Only if that succeeds, change `PortalLink.cpp`.

**Before**:

```cpp
constexpr auto kDefaultBase = "http://212.85.25.112:8081";
```

**After**:

```cpp
constexpr auto kDefaultBase = "https://sync.wajahatkanju.com";
```

Also migrate any saved `portal_sync_url`, and replace keys that were sent over HTTP.

**Done when:** no device traffic uses plain HTTP outside local development.

### Task 6: Show WhatsApp messages (D5) — DONE

1. Read the `Notification` type and the snapshot's JSON tag in the `shopfeed` package.
2. Add a failing `parseSnapshot` test in `monitor.test.ts` using those exact names.
3. Extend `MonitorSnapshot` and the parser; drop malformed rows.
4. Add a messages list to `MonitorPanel.svelte`, matching the existing theme.

**Done when:** a message moves from queued to sent on screen without a refresh. Portal renders only `queued`, `sent` and `delivered`, masked recipient only.

### Task 7: PIN reset

1. Read Platform's `src/application/command/reset_account.go`.
2. Confirm it resets a **POS PIN**, not an owner account.
3. Confirm which employee is targeted and who is allowed.
4. Only then design the endpoint and UI.

**Done when:** an authorized owner can reset one PIN, and others are refused.

### Task 8: Deploy and accept

See sections 14 and 15.

---

## 14. Testing

### Automated

```bash
cd /data/projects/pos/server/portal
npm run check
npm run test
npm run build
npx playwright test --headed

cd /data/projects/pos/server/sync
go test ./...

cd /data/projects/pos/desktop/build
gmake -j$(nproc) pos_app
```

Some Sync integration tests use Postgres; check their setup before reading a skip as a pass.

Portal suite, run 2026-12-10: 40 files, 385 tests, all passing. This replaces the earlier counts of 170 and 366.

Note: `vitest.config.ts` aliases `ws` to `node_modules/ws/wrapper.mjs`. `svelteTesting()` turns on the `browser` condition, which otherwise resolves `ws` to a stub that throws ("WebSocketServer is not a constructor"). Keep the alias if you touch the Vitest config.

### Smoke checks

```bash
cd /data/projects/pos/server/portal
bash scripts/auth-smoke.sh
curl http://212.85.25.112:8081/healthz
```

### End-to-end acceptance

1. Sign in with phone, password and TOTP.
2. Create a shop and open `/shops/<shop_id>`.
3. Generate a claim code.
4. Paste it into POS, Settings, Link to Storefront.
5. Complete a sale.
6. The sale appears without a refresh.
7. The WhatsApp message appears and moves to sent.
8. Disconnect the POS, sell, reconnect: the sale appears exactly once.
9. A different owner cannot open this shop's live data.

---

## 15. Deployment (Open)

### Local

```bash
cd /data/projects/pos/server/portal
npm run dev          # mock Sync + mock IAM/Platform, portal on :5173
npm run dev:stack    # real IAM/Platform/Sync + Caddy edge, portal on :8090
```

The portal builds (`npm run build`, `@sveltejs/adapter-node`) and runs locally.
Mock owner: phone `+923001234567`, password `correct-horse` (no TOTP).

### Production (`portal.wajahatkanju.com`) — blocked on server access

```bash
cd /data/projects/pos/server/portal
PUBLIC_SYNC_URL=https://sync.wajahatkanju.com docker compose up -d --build
```

Before going live:

- [ ] SSH into `root@212.85.25.112` (no keys available in this environment)
- [ ] DNS for `portal.wajahatkanju.com`
- [ ] Caddy proxies it to Portal (port 3000) and routes API paths to the right services
- [ ] WebSocket upgrade works for `/v1/sync/monitor/ws`
- [ ] `EDGE_URL` and `PUBLIC_SYNC_URL` set for production
- [ ] Database backup taken
- [ ] Rollback plan written
- [ ] Acceptance list passed

**No data loss / no logout:** the portal is a stateless facade. It holds no database and no
login state — auth is IAM's `__Host-iam-session` cookie shared with Platform via the same-origin
Caddy edge (`deploy/Caddyfile.edge`). Deploying the portal touches none of the IAM / Platform /
Sync databases, so existing owner sessions, shops, and claim codes are untouched. Nobody gets
logged out; nothing is deleted.

Do not disturb existing shops, WhatsApp sessions or Sync credentials.

---

## 16. Working rules

- **Domain first.** Keep business rules in pure modules, away from UI and transport.
- **Respect boundaries.** Consume published contracts; translate at the edge of your context.
- **Never guess** backend field names or behavior. Read the type or ask.
- **Test first.** A failing test, the smallest change, then clean up.
- **Small functions, clear names, one reason to change.**
- **Small edits.** Change what the task needs; avoid rewriting whole files.
- **Money** is integer minor units. Never use floating point for arithmetic.
- **Secrets** never go into the repository, logs or pasted output.
- **UI** keeps the existing theme; check visual changes in a real browser.

---

## 17. Open questions

1. Does anything already publish to the `sales` or `stock` feed?
2. What does the push handler accept for `ordering` events?
3. What is the ingest socket's route path?
4. What are the notification JSON field names? — Confirmed (see `application/shopfeed/notification.go`); Portal renders queued/sent/delivered only.
5. Where is `MonitorPanel` mounted?
6. Do shops created in Platform exist in Sync's storefront table?
7. Which Platform operation resets a POS PIN?
8. Does HTTPS work for Sync today?

---

## 18. Corrections to the previous document

| It said                                          | Now                                       |
| ------------------------------------------------ | ----------------------------------------- |
| Build `GET /v1/shops/{id}/sales` and `/messages` | Use the monitor socket                    |
| Sales and messages readable without auth         | Monitor access is authorized per shop     |
| POS calls `/v1/shops/{id}/link`                  | POS redeems, then claims                  |
| Redeem body has only `claim_code`                | It also has `request_secret`              |
| No live data in Portal yet                       | The monitor client exists                 |
| Everything needed is in one document             | Several tasks need the other repositories |

## Browser defaults checklist

Every new page: check these so nothing falls back to the browser's own look. Most are already handled globally in `src/routes/polish.css`, so a new page only needs to avoid fighting them.

- Text fields, dropdowns, checkboxes, radios, switches: use the shared styles. Don't set `appearance` on them in a page.
- Dates: use `src/lib/ui/DateField.svelte`. The browser's calendar popup cannot be styled.
- Number, search, tel, email fields: set `inputmode` where it helps, and `spellcheck="false"` on barcode or code fields.
- Always keep a visible keyboard focus ring (`:focus-visible`). Never use `outline: none` without a replacement.
- Colours come from the tokens in `src/lib/styles/tokens.css`. Check both themes.
- Dialogs, popovers and scrollbars follow the tokens and `color-scheme`.
- Progress bars and meters use the shared styles.
- Print the page once (Ctrl+P) if it is a report or a receipt.
- Custom pop-ups that can open near the bottom of the screen should open upwards when there is no room.
