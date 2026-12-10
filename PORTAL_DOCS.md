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
server/portal     git@github.com:WajahatKanju/Portal.git          main    a8544a5
desktop           (no remote)                                     dev     0ece31b

Server/sync endpoints (LIVE on 212.85.25.112:8081):
  GET  /healthz                              → {"data":{"status":"ok"},"ok":true}
  POST /v1/shops                             → Create shop, returns shop_id + storefront_url
  GET  /v1/shops/:shop_id                    → Returns linked status + storefront_url
  POST /v1/sync/push                         → POS pushes sales events
  POST /v1/sync/pull                         → Portal pulls events from a stream

Portal live (dev): http://localhost:5173  (npm run dev starts mock sync + mock IAM + portal)
Portal production: https://portal.wajahatkanju.com (target)

================================================================================
SECTION 1 — WHAT IS DONE (COMPLETED WORK)
================================================================================

Phase 0 — Portal Authentication ✅ (BUILT, committed, tests pass)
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
- Dev scripts: scripts/dev-full.sh, scripts/dev-edge.sh, scripts/dev-real.sh
- Deploy: deploy/Caddyfile.edge — edge in front of IAM + Platform + Sync + Portal

Phase 2 — Portal Shop Creation & Listing (Phase B) — NOT YET BUILT
This is what you build next.

Phase 3 — Portal Polish (UI Animation) ✅
- Entrance fades, loading skeletons, badge pulse (disconnected sync)
- Form focus states, success celebration, URL copy feedback
- Hero entrance animation, step hover effects, CTA glow
- SyncBadge pulse when disconnected, smooth transitions
- Mobile responsiveness, ARIA labels, focus management, reduced-motion support
- All 75 tests pass, build succeeds

Phase 4 — POS → Portal Linking (C++ Desktop) ✅ & BUILD VERIFIED
- src/application/PortalLink.h/.cpp — QObject singleton: links terminal to Portal shop_id, pushes completed sales to /v1/sync/push, retries offline
- src/presentation/qml/LinkStorefront.qml — paste Shop ID, validate via GET /v1/shops/:id, show link status
- src/presentation/qml/screens/LinkStorefrontTab.qml — Settings tab version
- src/main.cpp — exposes portalLink context property to QML (line 986-987)
- src/presentation/viewmodel/CheckoutViewModel.cpp — enqueueSale() on successful checkout (line 440-444)
- src/presentation/qml/screens/SettingsScreen.qml — adds "Link to Storefront" page + sidebar group
- cmake/Libraries.cmake — PortalLink.cpp in pos_application
- cmake/PosApp.cmake — PortalLink moved to pos_application (dedupe)
- QSettings keys: terminal/shop/portal_shop_id, terminal/shop/portal_pending, portal_sync_url, portal_api_key
- Build verified: pos_app and pos_gui_e2e link cleanly, all tests pass, app starts with no QML errors

================================================================================
SECTION 2 — PHASE B: SHOP CREATION & LISTING (WHAT YOU BUILD NEXT)
================================================================================

GOAL: After logging in, the owner can:
1. See a list of their shops (name, status, link status, storefront URL)
2. Create a new shop (name + domain type)
3. Click a shop to open its dashboard (link status, sales, WhatsApp messages)

PORTAL DOES NOT OWN SHOP DATA. It calls Platform through the edge:
- POST /v1/shops → Platform creates tenant + shop
- GET /v1/shops → Portal lists shops owned by this owner
- GET /v1/shops/:id → Shop details from Platform

Portal reads sync status from Sync:
- GET /v1/shops/:id → linked status + storefront_url (from sync)

DATA FLOW:
```
Browser (Portal) → Edge (Caddy) → Platform (create/list shops)
Browser (Portal) → Edge (Caddy) → Sync (read shop status, sales, messages)
```

================================================================================
SECTION 3 — EXACT CODE CONTEXT (COPY-PASTE READY)
================================================================================

3.1 EXISTING FILES YOU WILL TOUCH (do not rewrite, just modify)

src/routes/create-storefront/+page.svelte
  - Currently creates a shop via sync-client.createShop() and shows success card
  - Change: after successful creation, redirect to /shops/:shop_id instead of showing inline success
  - Keep the name + domain_type form as-is

src/routes/dashboard/[shopId]/+page.svelte
  - Currently shows shop name, storefront URL, link badge, auto-refresh
  - Change: fetch shop details from Portal's /v1/shops/:id (not sync directly)
  - Add "Recent Sales" section
  - Add "Recent WhatsApp Messages" section

src/lib/sync-client.ts
  - Already exists with createShop() and getShopStatus()
  - Add: listShops(), getShopSales(shopId), getShopMessages(shopId), createClaimCode(shopId), linkShop(shopId, claimCode)

3.2 NEW FILES YOU CREATE IN PORTAL

src/lib/shop/platform-client.ts
  - Typed HTTP client to Platform APIs through the edge
  - Methods: listShops(cookie), getShop(tenantId, shopId, cookie), createShop(name, domainType, domain, cookie)
  - Uses createIamClient() session cookie for auth (forwarded via cookies)

src/routes/shops/+page.svelte
  - Shop list page: table of shops (name, status, link status, storefront URL)
  - "Create new shop" button → /create-storefront
  - Click shop name → /shops/:id

src/routes/shops/+page.server.ts
  - Server endpoint: GET /shops
  - Calls Platform via createPlatformClient() with the request's cookie
  - Returns list of shops for this owner

src/routes/shops/[id]/+page.server.ts
  - Server endpoint: GET /shops/:id
  - Calls Platform Platform client.tenant() for shop details
  - Calls Sync shop status for linked status
  - Returns combined data

src/routes/shops/[id]/link/+page.svelte
  - Claim code display page
  - "Copy claim code" button
  - "Link POS" form (paste claim code from POS)
  - Shows link status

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
  Response: { data: { shops: [ { id, name, status, storefront_url, linked } ], ok: true }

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
  Response: { data: { sales: [ { order_id, total_minor, currency, occurred_at } ] }, ok: true }

GET /v1/shops/:shop_id/messages
  Request: none
  Response: { data: { messages: [ { order_id, kind, state, dispatched_at } ] }, ok: true }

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

PHASE B — Shop Creation & Listing (Day 1-2)

Step B1 — Platform client (src/lib/shop/platform-client.ts)
  Create typed client that calls Platform through the edge:
  - listShops(cookie) → GET /v1/shops (wait, Platform doesn't have list shops yet)
  
  Actually: Platform has ProvisionTenant + AddShop but no list shops yet.
  Portal can store created shops in its own DB (portal_shops table) OR
  Platform needs a list endpoint.
  
  Simplest approach: Portal stores created shops in its own DB table:
  portal_shops (shop_id, tenant_id, name, storefront_url, created_at)
  Portal's GET /v1/shops reads from its own DB.
  
  Wait — Platform's ProvisionTenant creates tenant + shop. Portal needs to know
  what shops belong to this owner. Options:
  a) Portal stores shop references in its own DB when user creates via Portal
  b) Platform adds list shops endpoint
  
  For Phase B, use option (a): Portal creates shop → Portal stores in its own DB
  → Portal lists from its own DB. Later, Platform can add list endpoint.

Step B2 — Shop list page (src/routes/shops/+page.svelte + +page.server.ts)
  - GET /shops → reads from Portal's own portal_shops table
  - Shows: shop name, status, storefront URL, link badge
  - Click shop → /shops/:id

Step B3 — Shop detail page (src/routes/shops/[id]/+page.server.ts + +page.svelte)
  - GET /shops/:id → combines Platform shop details + Sync link status
  - Shows: storefront URL, link badge, recent sales, recent WhatsApp messages

Step B4 — Update create-storefront flow
  - After successful shop creation → redirect to /shops/:shop_id
  - Show claim code button on dashboard

Step B5 — Claim code page (src/routes/shops/[id]/link/+page.svelte)
  - Generate claim code (POST /v1/shops/:id/claim-code)
  - Display code
  - POS link form (paste claim code from POS)

================================================================================
SECTION 7 — SAFETY GUARANTEES (NOTHING BREAKS)
================================================================================

| What you protect | How |
|-----------------|-----|
| Existing shops | Portal creates shops via Platform's existing ProvisionTenant/AddShop |
| WhatsApp sessions | Sync's shop_notification_handoffs untouched; Portal only reads |
| Existing POS installations | Platform's RegisterInstallation/ClaimInstallation unchanged |
| Existing sync credentials | sync_credentials read-only for Portal |
| Existing shop data | Portal only reads from Sync, never writes directly |

================================================================================
SECTION 8 — FILE INVENTORY (EVERYTHING YOU TOUCH)
================================================================================

### New files in Portal:
| File | Purpose |
|------|---------|
| src/lib/shop/platform-client.ts | Typed client to Platform APIs through edge |
| src/routes/shops/+page.svelte | Shop list UI |
| src/routes/shops/+page.server.ts | List shops server logic |
| src/routes/shops/[id]/+page.svelte | Shop detail dashboard UI |
| src/routes/shops/[id]/+page.server.ts | Shop details + sales + messages server logic |
| src/routes/shops/[id]/link/+page.svelte | Claim code display + POS link form |

### Modified files in Portal:
| File | Change |
|------|---------|
| src/routes/create-storefront/+page.svelte | After creation, redirect to /shops/:shop_id |
| src/routes/dashboard/[shopId]/+page.svelte | Add sales + WhatsApp message sections |
| src/lib/sync-client.ts | Add listShops, getShopSales, getShopMessages, createClaimCode, linkShop |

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

# Run portal tests
npm run test         # Vitest
npm run check        # TypeScript type check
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

1. Open `http://localhost:5173/login`
2. Enter phone `+923001234567`, password `correct-horse` → logged in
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
| server/portal | git@github.com:WajahatKanju/Portal.git | main | a8544a5 |
| desktop | (no remote) | dev | 0ece31b |

Desktop repo has no remote configured — add one if you want to push.

---

## 12. YOUR FIRST COMMIT

Start with Phase B: Shop creation and listing. Create the shop list page and server endpoint.

Begin:
```bash
cd /data/POS/server/portal
mkdir -p src/routes/shops
# Create src/routes/shops/+page.svelte
# Create src/routes/shops/+page.server.ts
# Create src/lib/shop/platform-client.ts
```

You do not touch `server/sync` or `server/platform` code — Portal is a consumer that calls their existing APIs. All existing shops, WhatsApp sessions, and sync credentials remain untouched.

================================================================================
END OF DOCUMENT
================================================================================