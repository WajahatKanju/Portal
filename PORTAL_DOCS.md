# Portal — Shop Management Portal
## Complete Architecture, Integration Roadmap & UI Polish Specification

> **Self-contained.** Clone `WajahatKanju/Portal.git` and read this document. You can build the Portal + `server/sync` shop API + desktop POS integration without opening any other repository. All external bounded contexts (inventory, shopping cart, shop identity) are documented here from the actual source code.

---

## 1. System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PORTAL (SvelteKit 5 + TypeScript)                    │
│  Port: 5173 (dev) / 3000 (prod)                                             │
│                                                                             │
│  Routes:                                                                    │
│    GET  /                                    Landing page                  │
│    GET  /create-storefront                  Shop creation form             │
│    GET  /dashboard                          My shops list                  │
│    GET  /dashboard/[shopId]                 Shop detail dashboard          │
│                                                                             │
│  Talks to:  server/sync (HTTP/JSON, CORS-gated)                            │
│  Stores:   localStorage (saved shops, browser-only)                        │
└─────────────────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTP/JSON (Origin-gated CORS)
                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SERVER/SYNC (Go) — Central Hub                            │
│  Port: 8081                                                                 │
│                                                                             │
│  Domain concepts:                                                           │
│    • ShopID — identifies a shop within a tenant                            │
│    • Stream — payment, ordering, inventory, treasury, catalog              │
│    • AcceptedEvent — immutable record of accepted events                   │
│                                                                             │
│  Portal endpoints:                                                          │
│    POST /v1/shops          → Create shop + provision credentials           │
│    GET  /v1/shops/:id      → Get shop status (linked, URL)                 │
│    GET  /healthz           → Health check                                  │
│                                                                             │
│  Database: Postgres                                                        │
│    Tables: storefronts, shop_dns_verification, sync_credentials            │
└─────────────────────────────────────────────────────────────────────────────┘
                              │
                              │ Event sync (pull/push over WebSocket/HTTP)
                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│   OTHER BOUNDED CONTEXTS (separate repos — reference only)                  │
│                                                                             │
│  local/inventory   → SKUs, stock, reservations, restocks, lots             │
│  terminal          → Shopping cart, checkout, tabs, customers               │
│  desktop           → POS Qt/QML application                                 │
│  storefront        → Public-facing website theme/catalog                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### End-to-End Data Flow

1. Shop owner opens **Portal**, creates a storefront (name + domain type)
2. Portal calls `POST /v1/shops` on `server/sync` → shop provisioned with `shop_id` + `storefront_url`
3. Portal dashboard shows the `shop_id` and a "Connect your POS" checklist
4. Desktop POS links to the shop via `shop_id` (pairing flow — next build phase)
5. POS sales flow through `server/sync` on `ordering`/`inventory` streams
6. Portal dashboard reflects shop status: `pending_dns` → `linked` → `active`

---

## 2. Repository & Tech Stack

| Field | Value |
|-------|-------|
| GitHub | `git@github.com:WajahatKanju/Portal.git` |
| Local path | `/data/POS/server/portal` |
| Branch | `main` |
| Framework | SvelteKit 5 (runes mode) + TypeScript |
| Styling | Plain CSS (CSS nesting), **no Tailwind** |
| Build tool | Vite |
| Package manager | npm |
| Deploy | Docker (`docker-compose.yml`) |
| Node version | 22+ |
| Tests | Vitest (jsdom) |
| Type check | `svelte-check` |

### Required runtime
- Node.js 22.x
- npm 10.x
- A running `server/sync` instance (Go) on `PUBLIC_SYNC_URL`

---

## 3. Complete Frontend Architecture

### 3.1 Project Structure

```
/data/POS/server/portal/
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── PORTAL_DOCS.md
├── README.md
├── static/
│   ├── favicon.svg
│   └── robots.txt
├── src/
│   ├── app.d.ts
│   ├── app.html
│   ├── lib/
│   │   ├── index.ts                 # Barrel export
│   │   ├── sync-client.ts           # Typed API client (anti-corruption layer)
│   │   ├── sync-client.test.ts      # Vitest tests (5 tests)
│   │   ├── shop/
│   │   │   ├── domain.ts            # Pure shop rules, validation, storage helpers
│   │   │   ├── gateway.ts           # Anti-corruption: UI ↔ server/sync
│   │   │   └── registry.ts          # localStorage saved shops
│   │   └── ui/
│   │       ├── CopyButton.svelte
│   │       ├── StorefrontPreview.svelte
│   │       └── SyncBadge.svelte
│   └── routes/
│       ├── +layout.svelte           # Root layout: nav, theme toggle, children
│       ├── +page.svelte             # Landing page (hero + 3 steps)
│       ├── portal.css               # Gold/dark theme tokens + components
│       ├── create-storefront/
│       │   └── +page.svelte         # Shop creation form
│       └── dashboard/
│           ├── +page.svelte         # My shops list (redirects to first shop)
│           └── [shopId]/
│               └── +page.svelte     # Shop detail dashboard
```

### 3.2 Theme System (Luxury Gold / Light)

`src/routes/portal.css` defines two themes mirroring the desktop POS `anaiza_luxury_gold.json` / `anaiza_luxury_light.json`:

| Token | Dark (Gold) | Light |
|-------|-------------|-------|
| Surface | `#1c1b19` | `#faf7f0` |
| Card | `#252320` | `#ffffff` |
| Primary (Gold) | `#c9a227` | `#7e6214` |
| Primary hover | `#e6c34d` | `#9a7a1e` |
| Border gold | `#c9a227` | `#d4af37` |
| Text | `#f5f1e6` | `#1a1714` |
| Glow | `#c9a22740` | `#d4af3740` |

- Font: **Plus Jakarta Sans** (Google Fonts)
- CSS nesting, custom properties, `prefers-reduced-motion` support
- Theme toggle persists to `localStorage`
- All components: cards, buttons, badges, inputs, fields, copy buttons, code blocks

### 3.3 Components

| Component | Purpose |
|-----------|---------|
| `SyncBadge` | Polls `/healthz` every 30s, shows sync server connected/disconnected |
| `CopyButton` | Clipboard copy with "Copied" feedback |
| `StorefrontPreview` | Illustration of how the storefront will look |
| `nav` | Sticky header with brand, Create / My Shops links, theme toggle |

---

## 4. Complete TypeScript Interfaces

All interfaces live in `src/lib/sync-client.ts` and `src/lib/shop/domain.ts`.

### `src/lib/sync-client.ts`

```typescript
const SYNC_URL = import.meta.env.PUBLIC_SYNC_URL || 'http://localhost:8081';

export interface CreateShopRequest {
	name: string;
	domain_type: 'subdomain' | 'custom';
	domain?: string;
}

export interface CreateShopResponse {
	shop_id: string;
	subdomain: string | null;
	status: string;
	storefront_url: string;
}

export interface ShopStatus {
	linked: boolean;
	storefront_url: string | null;
	shop_id: string | null;
}

class SyncClient {
	private base: string;
	constructor(base: string = SYNC_URL) { this.base = base; }

	private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
		const res = await fetch(`${this.base}${path}`, {
			headers: { 'Content-Type': 'application/json', ...options.headers },
			...options,
		});
		if (!res.ok) {
			const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
			throw new Error(`Sync API error: ${res.status} ${res.statusText} — ${body.error?.message ?? 'unknown'}`);
		}
		return ((await res.json()) as { data: T }).data;
	}

	async createShop(body: CreateShopRequest): Promise<CreateShopResponse> { ... }
	async getShopStatus(shopId: string): Promise<ShopStatus> { ... }
}

export const syncClient = new SyncClient();
```

### `src/lib/shop/domain.ts`

```typescript
export type DomainType = 'subdomain' | 'custom';

export interface ShopDraft {
	name: string;
	domainType: DomainType;
	customDomain: string;
}

export interface DraftErrors {
	name?: string;
	customDomain?: string;
}

export interface SavedShop {
	shopId: string;
	name: string;
	storefrontUrl: string | null;
	domainType: DomainType | null;
	addedAt: string;
}

export const MAX_NAME_LENGTH = 100;
export function validateDraft(draft: ShopDraft): DraftErrors { ... }
export function toCreateRequest(draft: ShopDraft) { ... }
export function previewSlug(name: string): string { ... }
export function safeWebUrl(url: string | null): string | null { ... }
export function initials(name: string): string { ... }
export function describeFailure(failure: unknown, syncUrl: string): string { ... }
```

---

## 5. Complete API Contract (server/sync — already built & deployed)

The Portal depends **only** on these endpoints on `server/sync`. All are implemented and running on `212.85.25.112:8081`.

### Base URL
```
http://212.85.25.112:8081   (VPS, production)
http://localhost:8081        (local development)
```

### CORS
`server/sync` allows CORS only from `SYNC_PORTAL_ORIGIN` (set to `https://portal.wajahatkanju.com` on VPS).

### `GET /healthz`
```json
{ "data": { "status": "ok" }, "ok": true }
```
Used by `SyncBadge` to show sync server status.

### `POST /v1/shops`
**Request:**
```json
{ "name": "string (1-100 chars)", "domain_type": "subdomain|custom", "domain": "string|null" }
```

**Success (201):**
```json
{ "data": { "shop_id": "uuid", "subdomain": "string|null", "status": "pending_dns", "storefront_url": "https://..." }, "ok": true }
```

**Errors:**
| Status | Code | Meaning |
|--------|------|---------|
| 400 | `invalid_argument` | Bad input |
| 409 | `already_exists` | Address taken |
| 500 | `internal` | Server error |

### `GET /v1/shops/:shop_id`
**Success (200):**
```json
{ "data": { "shop_id": "uuid", "storefront_url": "https://...", "linked": false }, "ok": true }
```

**Errors:**
| Status | Code | Meaning |
|--------|------|---------|
| 404 | `not_found` | Shop doesn't exist |
| 500 | `internal` | Server error |

---

## 6. Backend Implementation (server/sync — already committed & deployed)

All code is committed to `WajahatKanju/sync.git` and running on the VPS:

| File | Purpose |
|------|---------|
| `domain/storefront/storefront.go` | Shop Name, Address, Storefront aggregate, Repository interface |
| `application/storefront/service.go` | Create + Status use cases, UUID shop IDs |
| `infrastructure/persistence/postgres/storefront_repository.go` | Postgres implementation |
| `infrastructure/persistence/postgres/migrations/0007_storefronts.sql` | `storefronts` table migration |
| `infrastructure/transport/https/storefront.go` | `WithStorefront` middleware, `POST /v1/shops`, `GET /v1/shops/{id}`, CORS |
| `cmd/syncd/storefront.go` | Wiring: `SYNC_PORTAL_ORIGIN` + `SYNC_STOREFRONT_DOMAIN` env vars |
| `cmd/syncd/main.go` | Calls `withStorefront()` to wrap the HTTP handler |

### Database schema (`0007_storefronts.sql`)

```sql
CREATE TABLE storefronts (
    shop_id       UUID PRIMARY KEY,
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    subdomain     TEXT UNIQUE,
    custom_domain TEXT UNIQUE,
    created_at    TIMESTAMPTZ NOT NULL,
    CONSTRAINT storefronts_one_address
        CHECK ((subdomain IS NULL) <> (custom_domain IS NULL))
);
```

### VPS Environment Variables (`/root/pos-platform/.env`)

```
SYNC_DATABASE_URL=postgres://sync:...@127.0.0.1:5432/sync?sslmode=disable
SYNC_ADMIN_API_KEY=...
SYNC_CREDENTIAL_KEY=...
SYNC_LISTEN=0.0.0.0:8081
SYNC_LOG_LEVEL=info
SYNC_MESSAGING_URL=http://127.0.0.1:8083
SYNC_MESSAGING_API_KEY=...
SYNC_MONITOR_PLATFORM_URL=https://wajahatkanju.com
SYNC_PORTAL_ORIGIN=https://portal.wajahatkanju.com
SYNC_STOREFRONT_DOMAIN=wajahatkanju.com
```

---

## 7. Testing Strategy

### Go (server/sync) — `go test ./...`

| Test | File | Status |
|------|------|--------|
| `TestStorefrontCreateThenStatus` | `storefront_test.go` | Pass (in-memory repo) |
| `TestStorefrontRejections` | `storefront_test.go` | Pass |
| `TestStorefrontCORSStaysOnPortalRoutes` | `storefront_test.go` | Pass |
| `TestStorefrontCreateThenStatusIntegration` | `storefront_integration_test.go` | Pass (skips without DB) |
| `TestStorefrontValidationRejections` | `storefront_integration_test.go` | Pass (skips without DB) |

Run with DB:
```bash
STOREFRONT_TEST_DATABASE_URL="postgres://..." go test ./infrastructure/transport/https/ -run TestStorefront -v
```

### TypeScript (server/portal) — `npm run test`

| Test | File | Status |
|------|------|--------|
| `createShop posts to /v1/shops` | `sync-client.test.ts` | Pass |
| `createShop sends domain for custom domains` | `sync-client.test.ts` | Pass |
| `getShopStatus fetches /v1/shops/:id` | `sync-client.test.ts` | Pass |
| `createShop throws on non-ok response` | `sync-client.test.ts` | Pass |
| `getShopStatus throws on 404` | `sync-client.test.ts` | Pass |

Run:
```bash
cd /data/POS/server/portal
npm run test
```

---

## 8. Desktop POS Integration Points

The desktop POS (`/data/POS/desktop/`) already has shop identity infrastructure:

| File | Purpose |
|------|---------|
| `src/application/ShopConnection.cpp` | Reads/writes `terminal/shop/identity` in QSettings |
| `src/infrastructure/gateway/terminal/TerminalClient.cpp` | Sends `shop_id` in terminal calls, validates shop identity |
| `src/presentation/qml/HostShop.qml` | Host shop setup screen |
| `src/presentation/qml/JoinShop.qml` | Join shop with invitation link |
| `src/presentation/qml/screens/LoginScreen.qml` | Login screen |

### Next: POS → Portal Linking

The desktop POS needs a "Link to Storefront" screen that:
1. Asks for the `shop_id` from the Portal dashboard
2. Calls `GET /v1/shops/:id` on `server/sync` to validate
3. Stores the `shop_id` in QSettings (`terminal/shop/identity` or new key)
4. Tags new sales with the `shop_id` so they flow through `server/sync`

This closes the loop: Portal creates shop → POS links to shop → Sales flow to sync → Portal dashboard shows activity.

---

## 9. Full TODO List — "First Live Shop" Mission

### Phase 1: Portal Core (COMPLETED ✅)

| Task | Status |
|------|--------|
| SvelteKit project scaffolded | Done |
| Landing page with hero + 3 steps | Done |
| Create storefront form (name + domain type) | Done |
| Dashboard with shop detail + POS linking checklist | Done |
| Sync API client (anti-corruption layer) | Done |
| Theme system (gold/dark, CSS nesting) | Done |
| Vitest tests (5 tests) | Done |
| Dockerfile + docker-compose.yml | Done |
| Pushed to GitHub | Done |

### Phase 2: Server/Sync Shop API (COMPLETED ✅ & DEPLOYED ✅)

| Task | Status |
|------|--------|
| `domain/storefront/` — Name, Address, Storefront aggregate | Done |
| `application/storefront/service.go` — Create + Status use cases | Done |
| `infrastructure/persistence/postgres/` — Repository + migration | Done |
| `infrastructure/transport/https/` — Handlers + CORS middleware | Done |
| `cmd/syncd/storefront.go` — Wiring + env vars | Done |
| Go unit + integration tests | Done |
| Binary built & deployed to VPS | Done |
| VPS env vars set (`SYNC_PORTAL_ORIGIN`, `SYNC_STOREFRONT_DOMAIN`) | Done |
| Endpoints verified live on `212.85.25.112:8081` | Done |

### Phase 3: Portal Polish & Animation (NEXT — 2-3 hours)

| Task | Description |
|------|-------------|
| Dashboard `[shopId]` polish | Add entrance/fade animations, loading skeletons, micro-interactions |
| Create storefront polish | Add form field focus states, success confetti animation, URL copy celebration |
| Landing page polish | Add hero entrance animation, step hover effects |
| SyncBadge polish | Add pulse animation when disconnected, smooth transitions |
| Mobile responsiveness | Verify all pages work on mobile |
| Accessibility | ARIA labels, focus management, color contrast |

### Phase 4: POS → Portal Linking (2-3 days)

| Task | Description |
|------|-------------|
| POS "Link to Storefront" QML screen | Enter `shop_id`, validate via `GET /v1/shops/:id` |
| Store `shop_id` in QSettings | Save linked shop identity on the POS |
| Tag sales with `shop_id` | New sales include `shop_id` in the sync payload |
| Verify end-to-end | Make a sale on POS, see it reflected in Portal dashboard |

### Phase 5: Dashboard Enhancement (2-3 days)

| Task | Description |
|------|-------------|
| DNS verification panel (custom domains) | Show TXT record, verify button |
| Activity feed | Show recent sales, inventory events |
| Shop settings | Edit name, toggle domain type |
| Shop switching | Switch between multiple linked shops in the POS |

---

## 10. Deployment

### Portal (Docker)

```bash
cd /data/POS/server/portal
docker-compose up -d
```

Requires `PUBLIC_SYNC_URL` pointing to a running `server/sync` instance.

### server/sync (VPS)

Already running on `212.85.25.112` via `docker run --env-file /root/pos-platform/.env -v /root/pos-platform/bin/syncd:/syncd:ro alpine:3.19 /syncd`.

To redeploy after code changes:
```bash
# On dev machine
cd /data/POS/server/sync
CGO_ENABLED=0 go build -o bin/syncd ./cmd/syncd
cat bin/syncd | gzip -c | ssh root@212.85.25.112 "gunzip -c > /root/pos-platform/bin/syncd.new && chmod +x /root/pos-platform/bin/syncd.new"
ssh root@212.85.25.112 "docker stop pos-sync && docker rm pos-sync && mv /root/pos-platform/bin/syncd.new /root/pos-platform/bin/syncd && chmod +x /root/pos-platform/bin/syncd && docker run -d --name pos-sync --restart unless-stopped --network host --env-file /root/pos-platform/.env -v /root/pos-platform/bin/syncd:/syncd:ro alpine:3.19 /syncd"
```

---

## 11. Git Status

| Repo | Remote | Branch | Latest Commit |
|------|--------|--------|---------------|
| Portal | `git@github.com:WajahatKanju/Portal.git` | `main` | `d07239b` — test: add Vitest tests |
| Sync | `git@github.com:WajahatKanju/sync.git` | `main` | `3d7d8fa` — test: add integration tests |

Both repos are clean — no uncommitted changes.

---

## 12. Who Can Work On This

- **TypeScript/SvelteKit developer** — Portal UI, dashboard polish, animations
- **Go developer** — server/sync endpoints, database migrations, POS linking API
- **Qt/QML developer** — desktop POS "Link to Storefront" screen

No knowledge of Shopify, website builder from scratch, or new bounded contexts is required for the immediate next phases.

---

## 13. Immediate Next Step

**Phase 3 — Portal Polish.** The server API is live and tested. The Portal UI works but needs:
1. Animation polish (entrance transitions, hover states, success celebrations)
2. Dashboard refinement (loading skeletons, better empty states)
3. Mobile verification

Then **Phase 4** — connect the desktop POS to the shop via `shop_id`.

Want me to start on Phase 3 (portal UI polish with animations) or Phase 4 (POS linking)?
