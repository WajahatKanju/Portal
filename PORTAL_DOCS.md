================================================================================
THE UNIFIED PORTAL — FULL ARCHITECTURE DOCUMENT
================================================================================
Generated: 2026-12-09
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
server/portal     git@github.com:WajahatKanju/Portal.git          main    25b0f45
desktop           (no remote configured)                          dev     0ece31b

Server/sync endpoints (LIVE on 212.85.25.112:8081):
  GET  /healthz                              → {"data":{"status":"ok"},"ok":true}
  POST /v1/shops                             → Create shop, returns shop_id + storefront_url
  GET  /v1/shops/:shop_id                    → Returns linked status + storefront_url
  POST /v1/sync/push                         → POS pushes sales events
  POST /v1/sync/pull                         → Portal pulls events from a stream

Portal live (dev): http://localhost:5173  (npm run dev starts mock sync + portal)
Portal production: https://portal.wajahatkanju.com (target)

================================================================================
SECTION 1 — WHAT IS DONE (COMPLETED WORK)
================================================================================

Phase 1 — Portal Core (SvelteKit + TypeScript) ✅
- Landing page: src/routes/+page.svelte — hero + 3 steps (Name shop, Get Shop ID, Connect POS)
- Create storefront: src/routes/create-storefront/+page.svelte — name + domain type (subdomain/custom)
- Dashboard shop detail: src/routes/dashboard/[shopId]/+page.svelte — link status badge, storefront URL, copy ID, checklist
- Layout: src/routes/+layout.svelte — sticky nav, theme toggle (gold/dark)
- Theme: src/routes/portal.css — CSS nesting, Plus Jakarta Sans, luxury gold (#C9A227 on #1C1B19) and light (#7E6214 on #FAF7F0)
- Sync API client: src/lib/sync-client.ts — createShop(), getShopStatus()
- Shop domain logic: src/lib/shop/domain.ts — validation, draft, previewSlug, safeWebUrl, initials, describeFailure
- Shop gateway: src/lib/shop/gateway.ts — anti-corruption layer UI ↔ server/sync
- Shop registry: src/lib/shop/registry.ts — localStorage saved shops
- UI components: SyncBadge.svelte, CopyButton.svelte, StorefrontPreview.svelte
- Vitest tests: src/lib/sync-client.test.ts — 5 tests, all pass
- Dev tools: src/lib/dev/DevToolsButton.svelte — seed test shop, simulate sync down/linked, reset mock, clear saved shops
- Mock sync server: dev/mock-sync/ — programmable mock on port 8081
- Docker: Dockerfile, docker-compose.yml, .dockerignore, .env.example
- Vitest config: vitest.config.ts — jsdom environment, #lib alias
- Build: npm run build passes, npm run test passes (75 tests), npm run check passes

Phase 2 — server/sync Shop API (Go) ✅ & DEPLOYED to VPS
- domain/storefront/storefront.go — Shop Name, Address, Storefront aggregate, Repository interface
- application/storefront/service.go — Create + Status use cases, UUID shop IDs
- infrastructure/persistence/postgres/storefront_repository.go — Postgres implementation
- migration 0007_storefronts.sql — shop_feed_streams, shop_notification_handoffs tables
- infrastructure/transport/https/storefront.go — WithStorefront middleware, POST /v1/shops, GET /v1/shops/{id}, CORS for portal origin
- cmd/syncd/storefront.go — Wiring: SYNC_PORTAL_ORIGIN + SYNC_STOREFRONT_DOMAIN env vars
- cmd/syncd/main.go — Calls withStorefront() to wrap HTTP handler
- Go unit + integration tests: storefront_test.go, storefront_integration_test.go — all pass
- Binary built & deployed to VPS 212.85.25.112
- VPS env vars set: SYNC_PORTAL_ORIGIN=https://portal.wajahatkanju.com, SYNC_STOREFRONT_DOMAIN=wajahatkanju.com, SYNC_LISTEN=0.0.0.0:8081
- Endpoints verified live: /healthz, POST /v1/shops, GET /v1/shops/:id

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
- src/presentation/qml/screens/LinkStorefrontTab.qml — Settings tab version with link status badge + open window
- src/main.cpp — exposes portalLink context property to QML (line 986-987)
- src/presentation/viewmodel/CheckoutViewModel.cpp — enqueueSale() on successful checkout (line 440-444)
- src/presentation/qml/screens/SettingsScreen.qml — adds "Link to Storefront" page + sidebar group
- cmake/Libraries.cmake — PortalLink.cpp in pos_application
- cmake/PosApp.cmake — PortalLink moved to pos_application (dedupe)
- QSettings keys: terminal/shop/portal_shop_id, terminal/shop/portal_pending, portal_sync_url, portal_api_key
- Build verified: pos_app and pos_gui_e2e link cleanly, all tests pass, app starts with no QML errors

================================================================================
SECTION 2 — WHAT WE NEED TO DO (PHASE 4.1: UNIFIED PORTAL)
================================================================================

GOAL: portal.wajahatkanju.com becomes the single web page where a shop owner:
1. Logs in (phone/SMS)
2. Sees their shops (create new, list existing)
3. Clicks "Connect POS" → sees a claim code
4. Pastes that claim code into C++ POS once → sales appear in Portal dashboard

No parallel systems. No multiple steps. One page, one claim code, one flow.

CURRENT STATE OF EACH SYSTEM (reference only — you do not rewrite these):

SERVER/PLATFORM (Go) — system of record for tenants, shops, owners, WhatsApp setup
- domain/entity/shop.go — Shop {id, tenantID, name, status, createdAt, updatedAt}
- application/command/provision_tenant.go — Creates tenant + first shop atomically
- application/command/add_shop.go — Adds another shop to existing tenant
- application/command/register_installation.go — POS device links to shop (TenantID, ShopID, RequestSecret → InstallationID, ExpiresAt)
- application/command/claim_installation.go — POS completes link handshake with Sync → gets APIKey
- application/command/invite_owner.go — SMS invite flow (phone → setup token → setup URL → SMS)
- application/command/request_revocation.go — Revoke installation (calls Sync.Revoke)
- application/port/sync.go — Platform's contract TO Sync: RequestGrant, Revoke
- domain/aggregate/installation.go — InstallationRequest aggregate (request secret hash, link state)

SERVER/SYNC (Go) — data plane: POS event streams, notification handoffs, credentials
- infrastructure/persistence/postgres/migrations/0007_storefronts.sql — storefronts table schema
- infrastructure/persistence/postgres/shop_feed.go — Ingest (POS pushes sales), Project (read model), Reset (authority takeover)
- application/shopnotify/handoff.go — WhatsApp message dispatch worker (claim, dispatch, retry, expire, status refresh)
- application/shopnotify/messaging.go — HTTP client to Messaging service (idempotency key per event+recipient)
- application/shopfeed/feed.go — ShopFeedBatch, Event, Scope, ErrConflict, DecodeBatch, validatePayload
- Database tables (READ-ONLY for Portal):
    sync_credentials (installation_id, key_hash, shop_id, tenant_id, status)
    shop_feed_streams (tenant_id, shop_id, stream, installation_id, generation, ingested, projected, last_seen_at)
    shop_feed_events (tenant_id, shop_id, stream, position, event_id, occurred_at, fingerprint, payload)
    shop_monitor_sales (tenant_id, shop_id, order_id, occurred_at, payload) — projected read model
    shop_notification_handoffs (tenant_id, shop_id, event_id, position, order_id, kind, state, dispatched_at)

DESKTOP POS (C++/Qt/QML) — counter application
- src/application/PortalLink.h/.cpp — links terminal to Portal shop_id, pushes sales
- src/presentation/qml/LinkStorefront.qml — paste Shop ID, validate, link
- src/presentation/qml/screens/LinkStorefrontTab.qml — Settings tab version
- src/main.cpp — portalLink context property exposed to QML
- src/presentation/viewmodel/CheckoutViewModel.cpp — enqueueSale() on successful checkout
- QSettings keys: terminal/shop/portal_shop_id, terminal/shop/portal_pending, portal_sync_url, portal_api_key

================================================================================
SECTION 3 — PORTAL'S OWN DATABASE (NEW TABLES, SEPARATE FROM PLATFORM+SYNC)
================================================================================

Portal has its own PostgreSQL schema for owner sessions and claim codes. These do NOT touch Platform or Sync tables.

```sql
-- Portal owner sessions
CREATE TABLE portal_sessions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_phone  TEXT NOT NULL,
    owner_name   TEXT,
    tenant_id    TEXT NOT NULL,
    shop_id      TEXT,
    expires_at   TIMESTAMPTZ NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_portal_sessions_phone ON portal_sessions(owner_phone);
CREATE INDEX idx_portal_sessions_expires ON portal_sessions(expires_at);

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

SAFETY: These tables are separate from Platform and Sync databases. Existing shops, WhatsApp sessions, sync credentials, and POS installations are untouched.

================================================================================
SECTION 4 — NEW PORTAL API ENDPOINTS (YOU BUILD THESE)
================================================================================

Portal is a TypeScript/SvelteKit backend that calls Platform and Sync APIs.

4.1 AUTHENTICATION (Portal currently has none)

| Endpoint | Method | Body | Purpose |
|----------|--------|------|---------|
| POST /v1/auth/send-code | POST | { phone } | Send SMS verification code (calls Platform Messaging) |
| POST /v1/auth/verify-code | POST | { phone, code } | Verify code, create session cookie, return owner info + shops |
| GET /v1/auth/session | GET | — | Return authenticated user + their shops |
| POST /v1/auth/logout | POST | — | Clear session cookie |

4.2 SHOP MANAGEMENT (Portal calls Platform)

| Endpoint | Method | Body | Purpose |
|----------|--------|------|---------|
| POST /v1/shops | POST | { name, domain_type, domain? } | Call Platform ProvisionTenant + AddShop, then Sync register installation |
| GET /v1/shops | GET | — | List shops owned by this user |
| GET /v1/shops/:id | GET | — | Shop details (name, status, storefront_url, link status) |
| POST /v1/shops/:id/claim-code | POST | — | Generate one-time claim code (6-8 chars, 15-min TTL) for POS linking |
| POST /v1/shops/:id/link | POST | { claim_code } | Link POS installation to shop (claim code → Platform ClaimInstallation → Sync RequestGrant) |

4.3 DASHBOARD DATA (Portal reads from Sync)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| GET /v1/shops/:id/sales | GET | Pull ordering stream events from Sync shop_monitor_sales |
| GET /v1/shops/:id/messages | GET | Pull notification stream events from Sync shop_notification_handoffs |
| GET /v1/shops/:id/status | GET | Get link status (linked or not) |

================================================================================
SECTION 5 — STEP-BY-STEP IMPLEMENTATION PLAN (ORDERED)
================================================================================

PHASE A — Portal Authentication (Day 1)
  [ ] Create src/routes/login/+page.svelte — phone input + SMS code input
  [ ] Create src/routes/login/+page.server.ts — send/verify SMS (calls Platform Messaging)
  [ ] Create src/lib/auth/session.ts — session cookie management (set/read/clear)
  [ ] Create src/lib/auth/hooks.ts — SvelteKit hook to protect shop routes (redirect to /login if no session)
  [ ] Update src/routes/+layout.svelte — show login/logout button based on session
  [ ] Protect /create-storefront, /shops, /dashboard/[shopId] — redirect to /login if unauthenticated

PHASE B — Shop Creation & Listing (Day 1-2)
  [ ] Create src/lib/shop/platform-client.ts — typed client to Platform APIs (ProvisionTenant, AddShop, list shops, get shop)
  [ ] Update src/routes/create-storefront/+page.svelte — after successful creation, redirect to /shops/:id and show claim code button
  [ ] Create src/routes/shops/+page.svelte — shop list with names, statuses, link badges
  [ ] Create src/routes/shops/+page.server.ts — list shops (calls Platform)
  [ ] Update src/routes/dashboard/[shopId]/+page.svelte — show shop name, storefront URL, link status, recent sales, WhatsApp messages

PHASE C — One-Step POS Connection (Day 2)
  [ ] Create src/routes/shops/[id]/link/+page.svelte — show claim code, POS link form, copy code button
  [ ] Create claim code generation endpoint (POST /v1/shops/:id/claim-code) — 6-8 char code, 15-min TTL, stored in portal_claim_codes
  [ ] Create link endpoint (POST /v1/shops/:id/link) — accepts claim code, calls Platform ClaimInstallation → Sync RequestGrant, returns API key
  [ ] Update desktop LinkStorefront.qml — accept claim code instead of raw shop_id; call Portal /v1/shops/:id/link
  [ ] Update PortalLink.cpp — add linkWithClaimCode(claimCode) method

PHASE D — Dashboard Shows Live Data (Day 2-3)
  [ ] Create GET /v1/shops/:id/sales — reads Sync shop_monitor_sales for this shop
  [ ] Create GET /v1/shops/:id/messages — reads Sync shop_notification_handoffs for this shop
  [ ] Update dashboard [shopId] page — "Recent Sales" section (order_id, total, timestamp, status)
  [ ] Update dashboard [shopId] page — "Recent WhatsApp Messages" section (recipient, kind, state, delivered_at)
  [ ] Update link badge to show real-time linked/unlinked status

PHASE E — Polish & Deploy (Day 3)
  [ ] Vitest tests for new Portal endpoints
  [ ] Type check (npm run check) and build (npm run build)
  [ ] Docker build and deploy to VPS
  [ ] Caddy reverse proxy: portal.wajahatkanju.com → portal (port 3000)
  [ ] End-to-end test: create shop in Portal → copy claim code → paste in POS → make sale → see in Portal dashboard

================================================================================
SECTION 6 — EXACT CODE CONTEXT (COPY-PASTE READY)
================================================================================

6.1 Portal sync-client additions (src/lib/sync-client.ts)

Add these methods to the SyncClient class:

```typescript
async listShops(): Promise<Shop[]> {
    return this.request<Shop[]>('/v1/shops', { method: 'GET' });
}

async getShopSales(shopId: string): Promise<SaleEvent[]> {
    return this.request<SaleEvent[]>(`/v1/shops/${shopId}/sales`, { method: 'GET' });
}

async getShopMessages(shopId: string): Promise<MessageEvent[]> {
    return this.request<MessageEvent[]>(`/v1/shops/${shopId}/messages`, { method: 'GET' });
}

async createClaimCode(shopId: string): Promise<{ code: string; expires_at: string }> {
    return this.request<{ code: string; expires_at: string }>('/v1/shops/' + shopId + '/claim-code', {
        method: 'POST',
    });
}

async linkShop(shopId: string, claimCode: string): Promise<{ linked: boolean; shop_id: string }> {
    return this.request<{ linked: boolean; shop_id: string }>('/v1/shops/' + shopId + '/link', {
        method: 'POST',
        body: JSON.stringify({ claim_code: claimCode }),
    });
}
```

6.2 Desktop PortalLink.cpp addition

Add to PortalLink.cpp:

```cpp
Q_INVOKABLE void linkWithClaimCode(const QString &claimCode);
```

Implementation:
```cpp
void PortalLink::linkWithClaimCode(const QString &claimCode) {
    setState("checking");
    QJsonObject body{{"claim_code", claimCode}};
    QNetworkRequest req(QUrl(baseUrl() + "/v1/shops/link")); // or per-shop endpoint
    req.setHeader(QNetworkRequest::ContentTypeHeader, "application/json");
    auto *reply = m_net.post(req, QJsonDocument(body).toJson(QJsonDocument::Compact));
    connect(reply, &QNetworkReply::finished, this, [this, reply] {
        reply->deleteLater();
        const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        if (status >= 200 && status < 300) {
            const auto d = dataOf(reply->readAll());
            m_storefrontUrl = pick(d, {"storefront_url", "url"});
            m_shopName = pick(d, {"name", "shop_name"});
            QSettings().setValue(kShopId, d.value("shop_id").toString());
            emit linkChanged();
            setState("linked");
            flush();
        } else {
            setState("error", tr("Link failed. Check the claim code."));
        }
    });
}
```

6.3 Desktop LinkStorefront.qml change

Replace shop_id text field with claim code text field:
```qml
TextField {
    id: codeField
    anchors.fill: parent
    placeholderText: qsTr("Claim code (e.g. ABC-123-XYZ)")
    onAccepted: linkBtn.clicked()
}
```

Change link button:
```qml
Button {
    text: win.linked ? qsTr("Re-check") : qsTr("Link")
    onClicked: link.linkWithClaimCode(codeField.text)
}
```

---

## 7. SAFETY GUARANTEES (NOTHING BREAKS)

| What you protect | How |
|-----------------|-----|
| Existing shops | Portal creates shops via Platform's existing `ProvisionTenant`/`AddShop` — same code path Platform already uses |
| WhatsApp sessions | Sync's `shop_notification_handoffs` and `Messaging` are untouched; Portal only reads them |
| Existing POS installations | Platform's `RegisterInstallation`/`ClaimInstallation` are unchanged; Portal adds claim-code layer on top |
| Existing sync credentials | `sync_credentials` table is read-only for Portal; Portal never writes API keys directly |

---

## 8. FILE INVENTORY (EVERYTHING YOU TOUCH)

### New files in Portal:
| File | Purpose |
|------|---------|
| src/routes/login/+page.svelte | Phone + SMS code login UI |
| src/routes/login/+page.server.ts | Send/verify SMS code server logic |
| src/lib/auth/session.ts | Session cookie management |
| src/lib/auth/hooks.ts | SvelteKit session protection hook |
| src/lib/shop/platform-client.ts | Typed client to Platform APIs |
| src/routes/shops/+page.svelte | Shop list UI |
| src/routes/shops/+page.server.ts | List shops server logic |
| src/routes/shops/[id]/link/+page.svelte | Claim code display + POS link form |
| src/routes/shops/[id]/+page.server.ts | Shop details + sales + messages server logic |

### Modified files in Portal:
| File | Change |
|------|---------|
| src/routes/create-storefront/+page.svelte | After creation, redirect to /shops/:id and show claim code |
| src/routes/dashboard/[shopId]/+page.svelte | Add sales + WhatsApp message sections |
| src/lib/sync-client.ts | Add listShops, getShopSales, getShopMessages, createClaimCode, linkShop |

### Modified files in Desktop POS:
| File | Change |
|------|---------|
| src/presentation/qml/LinkStorefront.qml | Accept claim code instead of raw shop_id |
| src/application/PortalLink.cpp | Add linkWithClaimCode(claimCode) method |

---

## 11. COMMANDS TO BUILD & TEST

```bash
# Portal dev (mock sync + portal together)
cd /data/POS/server/portal
npm run dev          # localhost:5173 portal + :8081 mock sync

# Run portal tests
npm run test         # Vitest (75 tests)
npm run check        # TypeScript type check
npm run build        # Production build

# Test server/sync endpoints (live on VPS)
curl http://212.85.25.112:8081/healthz
curl -X POST http://212.85.25.112:8081/v1/shops -H "Content-Type: application/json" -d '{"name":"Test Shop","domain_type":"subdomain"}'

# Build desktop POS
cd /data/POS/desktop/build && gmake -j$(nproc) pos_app

# Portal production deploy
cd /data/POS/server/portal
PUBLIC_SYNC_URL=https://sync.wajahatkanju.com docker compose up -d --build
```

---

## 12. END-TO-END TEST (THE MAGIC MOMENT)

1. Open `http://localhost:5173/login` (or production portal.wajahatkanju.com/login)
2. Enter phone number → receive SMS code → verify → logged in
3. Click "Create Shop" → enter "Wajahat's General Store" → shop created
4. Dashboard shows shop + "Connect POS" button → click → shows claim code "ABC-123-XYZ"
5. Open POS desktop app → Settings → Link to Storefront → paste "ABC-123-XYZ" → click Link
6. POS badge shows "Linked to Wajahat's General Store"
7. Make a sale on POS → complete checkout
8. Open Portal dashboard at `/shops/<shop_id>` → sale appears in "Recent Sales"

---

## 13. GIT STATUS

| Repo | Remote | Branch | Commit |
|------|--------|--------|--------|
| server/sync | git@github.com:WajahatKanju/sync.git | main | 3d7d8fa |
| server/portal | git@github.com:WajahatKanju/Portal.git | main | 25b0f45 |
| desktop | (no remote) | dev | 0ece31b |

Desktop repo has no remote configured — add one if you want to push.

---

## 14. YOUR FIRST COMMIT

Start with Phase A: Portal authentication. Create the login page and session middleware. Everything else builds on it.

Begin:
```bash
cd /data/POS/server/portal
mkdir -p src/routes/login
# Create src/routes/login/+page.svelte
# Create src/routes/login/+page.server.ts
# Create src/lib/auth/session.ts
```

You do not touch `server/sync` or `server/platform` code — Portal is a consumer that calls their existing APIs. All existing shops, WhatsApp sessions, and sync credentials remain untouched.

================================================================================
END OF DOCUMENT
================================================================================