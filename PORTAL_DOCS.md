================================================================================
THE UNIFIED PORTAL — FULL ARCHITECTURE DOCUMENT
================================================================================
Generated: 2026-12-10
Workspace: /data/POS

Purpose: Single self-contained document for building the unified shop management
portal at portal.wajahatkanju.com. One web page where a shop owner logs in,
manages their shop, connects their C++ POS with one claim code, and sees sales
and WhatsApp messages flow in real time.

This document contains ALL file names, interfaces, database schemas, and code
context. You do not need to open any other repository to build this.

================================================================================
SECTION 0 — GIT STATUS (ALL CLEAN)
================================================================================

Repo              Remote                                          Branch  Commit
─────────────────────────────────────────────────────────────────────────────
server/sync       git@github.com:WajahatKanju/sync.git            main    3d7d8fa
server/portal     git@github.com:WajahatKanju/Portal.git          main    da1d3a1
desktop           (no remote)                                     dev     0ece31b

Server/sync endpoints (LIVE on 212.85.25.112:8081):
  GET  /healthz                              → {"data":{"status":"ok"},"ok":true}
  POST /v1/shops                             → Create shop, returns shop_id + storefront_url
  GET  /v1/shops/:shop_id                    → Returns linked status + storefront_url
  POST /v1/sync/push                         → POS pushes sales events
  POST /v1/sync/pull                         → Portal pulls events from a stream

Portal live (dev): http://localhost:5173  (npm run dev starts mock sync + mock IAM + portal)
Portal via edge:   http://localhost:8090   (npm run dev:stack starts IAM + Platform + Sync + Edge + Portal)

================================================================================
SECTION 1 — WHAT IS DONE (COMPLETED WORK)
================================================================================

Phase 0 — Portal Authentication ✅ (BUILT, committed, 170 tests pass)
Portal does NOT manage its own passwords/SMS. It delegates all authentication
to IAM through the edge (Caddy), which fronts IAM + Platform + Sync.

Auth files (all committed, all tests pass):
- src/routes/login/+page.svelte — Login page (IamLoginFlow component)
- src/lib/iam/ui/IamLoginFlow.svelte — Phone step → password step → optional TOTP
- src/lib/auth/ui/PhoneStep.svelte — E.164 phone entry with country picker
- src/lib/iam/ui/PasswordStep.svelte — Password + authenticator code
- src/lib/auth/ui/login.css — Luxury gold/dark theme, shake/fade animations
- src/lib/auth/phone.ts — normalizePhone(), maskPhone() (E.164)
- src/lib/auth/phone-format.ts — Live typing format, country detection
- src/lib/auth/client.ts — Shared Result/Sent/Failure types
- src/lib/auth/guard.ts — Route redirect logic (login ↔ dashboard)
- src/lib/auth/redirect.ts — safeNext() for post-login target
- src/lib/auth/hooks.ts — attachOwner(), guardRequest(), markPrivate()
- src/lib/auth/types.ts — Owner { tenantId, assurance }
- src/lib/iam/client.ts — createIamClient() — tenantByPhone(), signIn(), session(), logout()
- src/lib/iam/platform.ts — createPlatformClient() — tenant() lookup
- src/lib/iam/runtime.ts — getEdgeUrl() — resolves EDGE_URL env var
- src/lib/iam/config.ts — edgeUrl() — validates EDGE_URL
- src/lib/iam/nav.ts — navOwner() — gets shop name from Platform
- src/hooks.server.ts — attachOwner + guardRequest + markPrivate per request
- src/routes/+layout.server.ts — navOwner() loads owner name from Platform
- src/routes/+layout.svelte — Sticky nav, theme toggle, Sign in / Sign out
- dev/mock-iam/server.ts — Mock IAM + Platform edge on port 8082
- dev/mock-iam/handler.ts — OWNERS (2 test owners), PASSWORD, TOTP_CODE
- dev/mock-sync/ — Mock sync server on port 8081
- E2E tests: e2e/auth.ts, e2e/route-protection.spec.ts
- E2E tests: e2e/create-storefront.spec.ts, e2e/dashboard.spec.ts
- Auth smoke script: scripts/auth-smoke.sh — curl-based auth flow test
- Dev scripts: scripts/dev-full.sh, scripts/dev-edge.sh, scripts/dev-real.sh,
  scripts/dev-stack.sh (starts IAM + messaging + platform + sync + edge + portal)
- Deploy: deploy/Caddyfile.edge — edge in front of IAM + Platform + Sync + Portal

Phase B — Portal Shop Creation & Listing ✅ (BUILT)
Shop listing via Platform is built:
- src/routes/shops/+page.svelte — Shop list UI (monogram, name, status badge, main shop)
- src/routes/shops/+page.server.ts — Calls Platform tenant() via edge, returns shop list
- src/lib/shop/list.ts — loadShopList() — calls Platform tenant(), sorts shops (main first)
- src/routes/shops/[id]/+page.svelte — Shop detail: claim code generation, copy button
- src/routes/shops/[id]/+page.server.ts — Loads shop from Platform, issues claim code via
  Platform's /v1/shops/:id/installation-claim-codes endpoint
- src/lib/shop/claim.ts — issueClaimCode() — POST to Platform's claim-code endpoint
- src/lib/shop/domain.ts — Pure shop rules (validation, draft, previewSlug, initials)
- src/lib/shop/claim.test.ts — Claim code tests
- src/lib/shop/list.test.ts — Shop list tests

Shop creation via Platform ✅ (BUILT)
- src/routes/create-storefront/+page.svelte — Creates shop via Platform (not sync)
- src/routes/create-storefront/+page.server.ts — createShopViaPlatform() POSTs to
  Platform /v1/shops with idempotency key, redirects to /shops/:shop_id on success
- src/lib/shop/create.ts — createShopViaPlatform() — full creation logic with retries

Phase 3 — Portal Polish (UI Animation) ✅
- Entrance fades, loading skeletons, badge pulse (disconnected sync)
- Form focus states, success celebration, URL copy feedback
- Hero entrance animation, step hover effects, CTA glow
- SyncBadge pulse when disconnected, smooth transitions
- Mobile responsiveness, ARIA labels, focus management, reduced-motion support
- All tests pass, build succeeds

Phase 4 — POS → Portal Linking (C++ Desktop) ✅ & BUILD VERIFIED
- src/application/PortalLink.h/.cpp — QObject singleton: links terminal to shop_id,
  pushes completed sales to /v1/sync/push, retries offline
- src/presentation/qml/LinkStorefront.qml — paste Shop ID, validate via GET /v1/shops/:id
- src/presentation/qml/screens/LinkStorefrontTab.qml — Settings tab version
- src/main.cpp — exposes portalLink context property to QML (line 986-987)
- src/presentation/viewmodel/CheckoutViewModel.cpp — enqueueSale() on successful checkout
  (line 440-444)
- src/presentation/qml/screens/SettingsScreen.qml — adds "Link to Storefront" page +
  sidebar group
- cmake/Libraries.cmake — PortalLink.cpp in pos_application
- cmake/PosApp.cmake — PortalLink moved to pos_application (dedupe)
- QSettings keys: terminal/shop/portal_shop_id, terminal/shop/portal_pending,
  portal_sync_url, portal_api_key
- Build verified: pos_app and pos_gui_e2e link cleanly, all tests pass, app starts
  with no QML errors

================================================================================
SECTION 2 — WHAT IS NOT DONE (REMAINING WORK)
================================================================================

PHASE C — One-Step POS Connection via Claim Code (NOT YET DONE)
Portal's shop detail page (src/routes/shops/[id]/+page.svelte) already generates
claim codes via Platform's claim-code endpoint. But the desktop POS still accepts
a raw shop_id and validates against Sync directly. It must accept a claim code
and call Portal /v1/shops/:id/link instead.

TODO:
  [ ] src/routes/shops/[id]/link/+page.svelte — claim code + POS link form
  [ ] Update desktop LinkStorefront.qml — accept claim code, call Portal
      /v1/shops/:id/link
  [ ] Update PortalLink.cpp — add linkWithClaimCode(claimCode) method

PHASE D — Dashboard Shows Live Data (NOT YET DONE)
Shop detail page currently shows shop name + claim code. It does NOT show:
- Recent sales (from Sync shop_monitor_sales)
- Recent WhatsApp messages (from Sync shop_notification_handoffs)
- Real-time link status updates

TODO:
  [ ] Create Portal endpoint GET /v1/shops/:id/sales — reads Sync shop_monitor_sales
  [ ] Create Portal endpoint GET /v1/shops/:id/messages — reads Sync shop_notification_handoffs
  [ ] Update src/routes/shops/[id]/+page.svelte — add sales + messages sections
  [ ] Update link badge to show real-time linked/unlinked status

PHASE E — PIN Reset from Portal (NOT YET DONE)
Owner wants to reset POS PINs from Portal. Platform has
src/application/command/reset_account.go but Portal does not call it.

TODO:
  [ ] Create Portal endpoint POST /v1/shops/:id/reset-pin — calls Platform reset endpoint
  [ ] Add PIN reset UI to shop detail page

PHASE E2 — WhatsApp Message Status from Portal (NOT YET DONE)
Portal should show WhatsApp message status per shop (from Sync shop_notification_handoffs).

TODO:
  [ ] Update dashboard [shopId] page — "Recent WhatsApp Messages" section

PHASE E3 — Saga Orchestration (NOT YET DONE)
The four services (IAM, Platform, Sync, Portal) should be orchestrated as a saga:
- IAM authenticates owner
- Platform provisions shop + installation
- Sync ingests POS sales
- Portal composes everything into one UI

TODO:
  [ ] Document the saga chain explicitly
  [ ] Ensure each service call is idempotent and recoverable

PHASE E4 — Production Deploy (NOT YET DONE)
  [ ] Docker build and deploy Portal to VPS
  [ ] Caddy reverse proxy: portal.wajahatkanju.com → portal (port 3000)
  [ ] End-to-end test: create shop in Portal → copy claim code → paste in POS →
      make sale → see in Portal dashboard

================================================================================
SECTION 3 — EXACT CODE CONTEXT (COPY-PASTE READY)
================================================================================

3.1 EXISTING FILES YOU WILL TOUCH (do not rewrite, just modify)

src/routes/create-storefront/+page.svelte
  - Currently creates a shop via sync-client.createShop() directly against sync
  - Change: after successful creation, redirect to /shops/:shop_id. Uses Platform
    client createShopViaPlatform() — ALREADY wired in +page.server.ts

src/routes/dashboard/[shopId]/+page.svelte
  - Currently shows shop name, storefront URL, link badge, auto-refresh
  - Change: fetch shop details from Portal's /v1/shops/:id (not sync directly)
  - Add "Recent Sales" section
  - Add "Recent WhatsApp Messages" section

src/lib/sync-client.ts
  - Already exists with createShop() and getShopStatus()
  - Add: listShops(), getShopSales(shopId), getShopMessages(shopId),
    createClaimCode(shopId), linkShop(shopId, claimCode)

3.2 NEW FILES YOU CREATE IN PORTAL

src/lib/shop/platform-client.ts
  - EXISTS: createPlatformClient() — typed client to Platform APIs through edge
  - Methods: tenant(tenantId) → returns TenantInfo { tenantId, displayName, status,
    mainShopId, shops: TenantShop[] }
  - Uses createIamClient() session cookie for auth (forwarded via cookies)

src/routes/shops/+page.svelte — EXISTS
src/routes/shops/+page.server.ts — EXISTS (calls loadShopList)
src/routes/shops/[id]/+page.svelte — EXISTS (claim code UI)
src/routes/shops/[id]/+page.server.ts — EXISTS (loads shop, issues claim code)

3.3 EXISTING DESKTOP FILES YOU MODIFY

src/presentation/qml/LinkStorefront.qml
  - Change from pasting raw shop_id to pasting claim code
  - Call Portal /v1/shops/:id/link instead of sync /v1/shops/:id

src/application/PortalLink.cpp
  - Add linkWithClaimCode(claimCode) method
  - POST /v1/shops/:id/link with { claim_code }

================================================================================
SECTION 4 — API CONTRACT (PORTAL → PLATFORM & SYNC)
================================================================================

4.1 Portal → Platform (through edge, using IAM session cookie)

POST /v1/shops
  Request: { name, domain_type: "subdomain"|"custom", domain? }
  Auth: Cookie header forwarded from browser session
  Response: { data: { shop_id, name, status, storefront_url }, ok: true }

GET /v1/shops
  Request: none
  Auth: Cookie header forwarded from browser session
  Response: { data: { shops: [ { id, name, status, storefront_url, linked } ],
    ok: true }

GET /v1/shops/:shop_id
  Request: none
  Auth: Cookie header forwarded from browser session
  Response: { data: { shop_id, name, status, storefront_url, linked }, ok: true }

POST /v1/shops/:shop_id/link
  Request: { claim_code }
  Auth: Cookie header forwarded from browser session
  Response: { data: { linked: true, shop_id }, ok: true }

4.2 Portal → Sync (read-only, no auth cookie needed for public shop status)

GET /v1/shops/:shop_id
  Request: none
  Response: { data: { shop_id, storefront_url, linked }, ok: true }

GET /v1/shops/:shop_id/sales
  Request: none
  Response: { data: { sales: [ { order_id, total_minor, currency, occurred_at } ] },
    ok: true }

GET /v1/shops/:shop_id/messages
  Request: none
  Response: { data: { messages: [ { order_id, kind, state, dispatched_at } ] },
    ok: true }

POST /v1/shops/:shop_id/reset-pin
  Request: { }
  Auth: Cookie header forwarded from browser session
  Response: { data: { reset: true }, ok: true }

================================================================================
SECTION 5 — PORTAL'S OWN DATABASE (SEPARATE FROM PLATFORM+SYNC)
================================================================================

Portal has its own PostgreSQL schema for claim codes. It does NOT touch Platform
or Sync tables. Existing shops, WhatsApp sessions, sync credentials are untouched.

```sql
-- Claim codes for one-step POS linking
CREATE TABLE portal_claim_codes (
    code         TEXT PRIMARY KEY,
    shop_id      TEXT NOT NULL,
    tenant_id    TEXT NOT NULL,
    expires_at   TIMESTAMPTZ NOT NULL,
    used_at      TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_portal_claim_codes_shop ON portal_claim_codes(shop_id);
CREATE INDEX idx_portal_claim_codes_expires ON portal_claim_codes(expires_at);
```

Portal does NOT need its own shop table — shops live in Platform. Portal only
caches the shop list temporarily for display.

================================================================================
SECTION 6 — STEP-BY-STEP IMPLEMENTATION PLAN (ORDERED)
================================================================================

PHASE A — Portal Authentication ✅ (COMPLETE)
  [x] src/lib/auth/ — phone step, password step, TOTP, session, guards
  [x] src/lib/iam/ — IAM client, Platform client, runtime, config
  [x] src/hooks.server.ts — attachOwner, guardRequest, markPrivate
  [x] src/routes/login/+page.svelte — IamLoginFlow
  [x] src/routes/+layout.svelte — owner nav, sign out
  [x] src/routes/+layout.server.ts — navOwner from Platform
  [x] dev/mock-iam/ — mock IAM + Platform edge on port 8082
  [x] e2e/route-protection.spec.ts — login redirects, protected pages, sign out
  [x] e2e/auth.ts — signIn helper for Playwright
  [x] .env.example — EDGE_URL, PUBLIC_SYNC_URL
  [x] scripts/dev-full.sh, dev-edge.sh, dev-real.sh, dev-stack.sh
  [x] scripts/auth-smoke.sh — curl-based auth flow test

PHASE B — Shop Creation & Listing ✅ (BUILT)
  [x] src/lib/shop/list.ts — loadShopList() via Platform tenant()
  [x] src/lib/shop/claim.ts — issueClaimCode() via Platform claim-code endpoint
  [x] src/routes/shops/+page.svelte — shop list UI
  [x] src/routes/shops/+page.server.ts — list shops server logic
  [x] src/routes/shops/[id]/+page.svelte — shop detail + claim code UI
  [x] src/routes/shops/[id]/+page.server.ts — shop details + claim code action
  [x] src/routes/create-storefront/+page.svelte — redirect to /shops/:id after create
  [x] src/routes/create-storefront/+page.server.ts — createShopViaPlatform()

PHASE C — One-Step POS Connection (Day 2)
  [ ] src/routes/shops/[id]/link/+page.svelte — claim code + POS link form
  [ ] Update desktop LinkStorefront.qml — accept claim code, call Portal link endpoint
  [ ] Update PortalLink.cpp — add linkWithClaimCode(claimCode)

PHASE D — Dashboard Shows Live Data (Day 2-3)
  [ ] Create GET /v1/shops/:id/sales — reads Sync shop_monitor_sales
  [ ] Create GET /v1/shops/:id/messages — reads Sync shop_notification_handoffs
  [ ] Update dashboard [shopId] page — "Recent Sales" + "Recent WhatsApp Messages"
  [ ] Update link badge to show real-time linked/unlinked status

PHASE E — PIN Reset from Portal (Day 3)
  [ ] Create Portal endpoint POST /v1/shops/:id/reset-pin — calls Platform reset endpoint
  [ ] Add PIN reset UI to shop detail page

PHASE E2 — WhatsApp Message Status from Portal (Day 3)
  [ ] Update dashboard [shopId] page — "Recent WhatsApp Messages" section

PHASE E3 — Saga Orchestration (Documented)
  [ ] Document the saga chain explicitly (see Section 7)

PHASE E4 — Production Deploy
  [ ] Docker build and deploy Portal to VPS
  [ ] Caddy reverse proxy: portal.wajahatkanju.com → portal (port 3000)
  [ ] End-to-end test: create shop in Portal → copy claim code → paste in POS →
      make sale → see in Portal dashboard

================================================================================
SECTION 7 — SAGA: SINGLE ORCHESTRATED FLOW ACROSS IAM + PLATFORM + SYNC
================================================================================

The system must not be three independent services. It must be one saga:

1. Shop owner signs in at portal.wajahatkanju.com (IAM authenticates via edge)
2. Portal lists shops via Platform (edge forwards cookie)
3. Portal creates shop via Platform ProvisionTenant (edge forwards cookie)
4. Portal shows claim code via Platform claim-code endpoint
5. POS pastes claim code → Portal /v1/shops/:id/link → Platform ClaimInstallation
   → Sync RequestGrant → POS gets API key → POS is linked
6. POS pushes sales via /v1/sync/push → Sync ingests → Shop feed events written
7. Portal reads sales via GET /v1/shops/:id/sales from Sync shop_feed_events
8. Portal reads WhatsApp messages via GET /v1/shops/:id/messages from Sync
   shop_notification_handoffs
9. Owner can reset PINs from Portal → Platform PIN reset endpoint (TODO)
10. Owner can view WhatsApp notification status from Portal → Sync handoffs (TODO)

The saga chain:
```
IAM (authenticate) → Platform (provision shop) → Sync (enroll device)
   ↓              ↓                           ↓
Portal ←─────────┴────────────────────────────┴── POS (push sales)
```

Each service owns its data:
- IAM: owners, tenants, passwords, TOTP, sign-up, sign-in
- Platform: shops, tenants, installations, claim codes, PIN management
- Sync: event streams, notification handoffs, message jobs
- Portal: the single UI that composes all three

================================================================================
SECTION 8 — FILE INVENTORY (EVERYTHING YOU TOUCH)
================================================================================

### New files in Portal:
| File | Purpose |
|------|---------|
| src/routes/login/+page.svelte | Login page (IamLoginFlow) — EXISTS |
| src/lib/iam/client.ts | IAM client (tenantByPhone, signIn, session, logout) — EXISTS |
| src/lib/iam/platform.ts | Platform client (tenant) — EXISTS |
| src/lib/iam/runtime.ts | getEdgeUrl() — EXISTS |
| src/lib/iam/config.ts | edgeUrl() — EXISTS |
| src/lib/iam/nav.ts | navOwner() — EXISTS |
| src/lib/auth/hooks.ts | attachOwner, guardRequest, markPrivate — EXISTS |
| src/hooks.server.ts | SvelteKit handle hook — EXISTS |
| src/lib/shop/list.ts | loadShopList() — EXISTS |
| src/lib/shop/claim.ts | issueClaimCode() — EXISTS |
| src/lib/shop/create.ts | createShopViaPlatform() — EXISTS |
| src/lib/shop/domain.ts | Pure shop rules — EXISTS |
| src/lib/shop/gateway.ts | Anti-corruption layer UI ↔ server/sync — EXISTS |
| src/lib/shop/registry.ts | localStorage saved shops — EXISTS |
| src/lib/shop/monitor.ts | WebSocket client for sync feed — EXISTS |
| src/lib/shop/monitor-access.ts | Permission check for live data — EXISTS |
| src/routes/shops/+page.svelte | Shop list UI — EXISTS |
| src/routes/shops/+page.server.ts | List shops server logic — EXISTS |
| src/routes/shops/[id]/+page.svelte | Shop detail dashboard UI — EXISTS |
| src/routes/shops/[id]/+page.server.ts | Shop details + claim code logic — EXISTS |
| src/routes/create-storefront/+page.svelte | Create shop form — EXISTS |
| src/routes/create-storefront/+page.server.ts | Create shop server logic — EXISTS |

### Modified files in Portal:
| File | Change |
|------|---------|
| src/lib/sync-client.ts | Add listShops, getShopSales, getShopMessages, createClaimCode, linkShop |
| src/routes/dashboard/[shopId]/+page.svelte | Add sales + WhatsApp message sections |

### Modified files in Desktop POS:
| File | Change |
|------|---------|
| src/presentation/qml/LinkStorefront.qml | Accept claim code instead of raw shop_id |
| src/application/PortalLink.cpp | Add linkWithClaimCode(claimCode) method |

---

## 9. COMMANDS TO BUILD & TEST

```bash
# Portal dev (mock sync + mock IAM + portal together)
cd /data/POS/server/portal
npm run dev          # localhost:5173 portal + :8081 mock sync + :8082 mock IAM

# Full real stack (IAM 8084, messaging 8083, platform 8085, sync 8081,
# edge 8090, portal 5173)
npm run dev:stack    # bash scripts/dev-stack.sh

# Run portal tests
npm run test         # Vitest (366 tests pass, 2 pre-existing mock-websocket failures)
npm run check        # TypeScript type check (0 errors, 0 warnings)
npm run build        # Production build
npm run test:e2e     # Playwright E2E tests

# Test server/sync endpoints (live on VPS)
curl http://212.85.25.112:8081/healthz

# Build desktop POS
cd /data/POS/desktop/build && gmake -j$(nproc) pos_app

# Portal production deploy
cd /data/POS/server/portal
PUBLIC_SYNC_URL=https://sync.wajahatkanju.com docker compose up -d --build

# Auth smoke test (dev)
bash scripts/auth-smoke.sh
```

---

## 10. END-TO-END TEST (THE MAGIC MOMENT)

1. Open `http://localhost:5173/login` (or `http://localhost:8090/login` via edge)
2. Enter phone `+923001234567`, password `correct-horse` → logged in
   (mock owners: +923001234567 / correct-horse / no TOTP;
    +923451234567 / correct-horse / TOTP 123456)
3. Click "Create Shop" → enter "Wajahat's General Store" → shop created
4. Dashboard shows shop + "Connect POS" button → click → shows claim code "ABC-123-XYZ"
5. Open POS desktop app → Settings → Link to Storefront → paste "ABC-123-XYZ" → click Link
6. POS badge shows "Linked to Wajahat's General Store"
7. Make a sale on POS → complete checkout
8. Open Portal dashboard at `/shops/<shop_id>` → sale appears in "Recent Sales"

---

## 11. GIT STATUS

| Repo | Remote | Branch | Commit |
|------|--------|--------|--------|
| server/sync | git@github.com:WajahatKanju/sync.git | main | 3d7d8fa |
| server/portal | git@github.com:WajahatKanju/Portal.git | main | 5da8172 |
| desktop | (no remote) | dev | 0ece31b |

Desktop repo has no remote configured — add one if you want to push.

---

## 12. YOUR FIRST COMMIT

Start with Phase B: Shop creation via Platform. Portal's create-storefront page
already calls createShopViaPlatform() — verify it redirects to /shops/:shop_id
and shows the claim code.

```bash
cd /data/POS/server/portal
# Verify create-storefront server action works
# Verify shops list page works
# Verify shops/[id] page generates claim code
```

You do not touch `server/sync` or `server/platform` code — Portal is a consumer
that calls their existing APIs. All existing shops, WhatsApp sessions, and sync
credentials remain untouched.

================================================================================
END OF DOCUMENT
================================================================================