# Portal — Shop Management Portal
## Bounded Context Documentation

---

## 1. Overview

The **Portal** is the standalone web management layer where shop owners connect their physical POS to an online storefront. It is an **independent, separately deployable bounded context** that talks only to `server/sync` APIs.

It does **not** depend on the desktop POS, terminal, Go local bounded contexts, or any Shopify integration. It is its own thing.

### Core responsibility
- Let a shop owner create a storefront
- Choose a subdomain (`myshop.portal.example.com`) or custom domain (`www.myshop.com`)
- Provision sync credentials so the desktop POS can link to this shop
- Manage shop settings, DNS verification, and storefront configuration

---

## 2. Repository

| Field | Value |
|-------|-------|
| GitHub | `git@github.com:WajahatKanju/Portal.git` |
| Path | `/data/POS/server/portal` |
| Branch | `main` |
| Framework | SvelteKit 5 + TypeScript |
| Styling | Plain CSS (nesting), no Tailwind |
| Build | Vite |
| Deploy | Docker (`docker-compose.yml`) |

---

## 3. Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Portal (SvelteKit)                        │
│  /create-storefront  →  POST /v1/shops  →  server/sync      │
│  /dashboard/:shopId  →  GET  /v1/shops/:id   →  server/sync  │
└─────────────────────────────────────────────────────────────┘
                                        │
                                        │ HTTP/JSON
                                        ▼
┌─────────────────────────────────────────────────────────────┐
│                 server/sync (Go)                             │
│  • shop registration                                         │
│  • shop credentials (API keys)                               │
│  • shop_feed_streams ownership                               │
│  • DNS verification                                          │
└─────────────────────────────────────────────────────────────┘
```

### Data flow
1. Shop owner visits `portal/`
2. Clicks "Create Storefront"
3. Enters shop name + domain type
4. Portal calls `POST /v1/shops` on `server/sync`
5. `server/sync` provisions shop + credentials, returns `shop_id` + `storefront_url`
6. Portal shows success + link to dashboard
7. Desktop POS later links to this `shop_id` via its own pairing flow

---

## 4. Project Structure

```
/data/POS/server/portal/
├── .env.example                  # Environment variables template
├── .gitignore                    # Node, build, env ignores
├── Dockerfile                    # Multi-stage Node build
├── docker-compose.yml            # Standalone + sync dependency
├── package.json                  # SvelteKit deps + scripts
├── tsconfig.json                 # TypeScript config
├── vite.config.ts                # Vite + SvelteKit plugin
├── README.md
├── static/                       # Static assets (favicon, robots.txt)
├── src/
│   ├── app.d.ts
│   ├── app.html
│   ├── lib/
│   │   ├── index.ts              # Barrel export
│   │   ├── assets/
│   │   │   └── favicon.svg
│   │   └── sync-client.ts        # Typed API client for server/sync
│   └── routes/
│       ├── +layout.svelte        # Root layout (nav, main)
│       ├── +page.svelte          # Landing page
│       └── create-storefront/
│           └── +page.svelte      # Shop creation form
```

---

## 5. Key Files

### `src/lib/sync-client.ts`
Typed HTTP client for `server/sync`. Exports `syncClient` singleton.

```ts
syncClient.createShop({ name, domain_type, domain? })
syncClient.getShopStatus(shopId)
```

Endpoints it expects on `server/sync`:
- `POST /v1/shops` → `{ shop_id, subdomain, status, storefront_url }`
- `GET /v1/shops/:id` → `{ linked, storefront_url, shop_id }`

### `src/routes/create-storefront/+page.svelte`
Form with:
- Shop / Organization name input
- Domain type toggle (subdomain vs custom)
- Custom domain input (conditional)
- Error banner
- Success card with storefront URL + "Manage Your Shop" button

### `src/routes/+page.svelte`
Landing page with headline, CTA buttons, and sync server status badge.

### `src/routes/+layout.svelte`
Sticky navigation bar with "Create Storefront" and "My Shops" links.

---

## 6. API Contract (to be implemented on server/sync)

### `POST /v1/shops`
**Request:**
```json
{
  "name": "Wajahat's General Store",
  "domain_type": "subdomain",
  "domain": null
}
```
or
```json
{
  "name": "My Shop",
  "domain_type": "custom",
  "domain": "www.myshop.com"
}
```

**Response:**
```json
{
  "shop_id": "shop-6ba1ccaa...",
  "subdomain": "wajahats-general-store",
  "status": "pending_dns",
  "storefront_url": "https://wajahats-general-store.portal.example.com"
}
```

### `GET /v1/shops/:shop_id`
**Response:**
```json
{
  "linked": true,
  "storefront_url": "https://wajahats-general-store.portal.example.com",
  "shop_id": "shop-6ba1ccaa..."
}
```

---

## 7. Database Schema (server/sync side — TODO)

Tables to add to `server/sync` Postgres:

```sql
CREATE TABLE shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    subdomain TEXT UNIQUE,
    custom_domain TEXT,
    status TEXT NOT NULL DEFAULT 'pending_dns', -- pending_dns, linked, active, revoked
    owner_installation_id UUID, -- the installation that owns this shop
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shop_dns_verification (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES shops(id),
    txt_record TEXT NOT NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 8. Deployment

### Docker (standalone)
```bash
cd /data/POS/server/portal
docker-compose up -d
```

Requires `PUBLIC_SYNC_URL` pointing to a running `server/sync` instance.

### Environment variables
| Variable | Default | Description |
|----------|---------|-------------|
| `PUBLIC_SYNC_URL` | `http://localhost:8081` | URL of server/sync backend |
| `PORT` | `3000` | Portal dev server port |

### Build
```bash
npm run build      # Production Vite build
npm run preview    # Preview production build locally
npm run dev        # Dev server with hot reload
npm run check      # TypeScript + Svelte check
```

---

## 9. What is NOT in scope (deliberately)

- ❌ Desktop POS integration (separate bounded context)
- ❌ Shopify connection (future phase)
- ❌ Local accounts / auth (explicitly deferred per user request)
- ❌ Drag-drop storefront editor (placeholder for now)
- ❌ Custom domain DNS verification automation (manual TXT for now)
- ❌ New Go bounded contexts (portal is TypeScript/Node)

---

## 10. Next Steps (in order)

1. **Implement `/v1/shops` and `/v1/shops/:id` on `server/sync`** — so the portal form actually works
2. **Add shop + DNS tables to `server/sync` Postgres**
3. **Test end-to-end:** portal creates shop → sync provisions it → desktop POS links to it
4. **Dashboard page** (`/dashboard/:shopId`) — view shop settings, domain status
5. **Storefront editor** — basic catalog/pages management (Phase 2)

---

## 11. Git

| Repo | Remote | Branch |
|------|--------|--------|
| Portal | `git@github.com:WajahatKanju/Portal.git` | `main` |

Latest commit: `e2a82ea` — fix SvelteKit 5 compatibility
Initial commit: `8e54a69` — feat: initial SvelteKit portal bounded context
