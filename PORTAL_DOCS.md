# Portal — Shop Management Portal
## Complete Architecture & Interface Specification

> **Self-contained.** A developer can clone `WajahatKanju/Portal.git`, read this document, and build the entire Portal + its required `server/sync` API without opening any other repository. All existing bounded context shapes (inventory, shop connection, shopping cart) are documented here from the actual source code.

---

## 1. Overview

The **Portal** is the standalone web management layer where shop owners connect their physical POS to an online storefront. It is an **independent, separately deployable bounded context**.

### What it does
- Shop owner creates a storefront (shop name + domain type)
- Chooses a subdomain (`myshop.portal.example.com`) or custom domain (`www.myshop.com`)
- Provisions sync credentials so the desktop POS can link to this shop
- Manages shop settings, DNS verification, and storefront configuration

### What it does NOT do (deferred)
- Desktop POS integration (separate bounded context)
- Shopify connection (future phase)
- Local accounts / auth (explicitly deferred per user request)
- Drag-drop storefront editor (placeholder for now)
- Custom domain DNS verification automation (manual TXT for now)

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

### Required runtime
- Node.js 22.x
- npm 10.x
- A running `server/sync` instance (Go) on `PUBLIC_SYNC_URL`

---

## 3. Existing Bounded Contexts (Reference from Source Code)

The Portal does **not** own inventory, shop connection, or shopping cart — those live in other repos. This section documents them accurately so a Portal developer understands the full ecosystem without opening other repos.

### 3.1 Shop Connection — `server/sync` (Go)

The sync server is the central hub that accepts events from POS installations and exposes them for pull. Key domain concepts:

#### `ShopID` (`server/sync/domain/valueobject/shop_id.go`)
```go
type ShopID struct {
    value string
}
func NewShopID(v string) (ShopID, error)
func (s ShopID) String() string
func (s ShopID) IsZero() bool
func (s ShopID) Equals(other ShopID) bool
```
- Identifies a shop within a tenant. Maps to `store_id` on the wire.
- Must be non-empty after trimming whitespace.

#### `Stream` (`server/sync/domain/valueobject/stream.go`)
```go
type Stream struct {
    value string
}
var knownStreams = map[string]struct{}{
    "payment":   {},
    "ordering":  {},
    "inventory": {},
    "treasury":  {},
    "catalog":   {},
}
func NewStream(v string) (Stream, error)
func KnownStreams() []string
```
- Only these five streams may be pushed or pulled. Adding a new stream is a protocol change, not a config option.
- `inventory` stream carries stock events from the inventory bounded context.

#### `AcceptedEvent` (`server/sync/domain/entity/accepted_event.go`)
```go
type AcceptedEvent struct {
    eventID        string
    installationID primitives.DeviceID
    tenantID       primitives.TenantID
    shopID         valueobject.ShopID
    stream         valueobject.Stream
    schemaVersion  int
    eventType      string
    payload        []byte
    occurredAt     time.Time
    receivedAt     time.Time
    seq            int64
}
```
- Immutable record of one event the server accepted from one installation on one stream.
- Identity is `EventID`; two events with the same ID must have identical business content or the batch is rejected with `ErrEventConflict`.
- `ToEnvelope()` converts back to wire form for pull.
- `ContentEquals()` compares only business content (Type, SchemaVersion, Payload, OccurredAt), not server-assigned scope fields.

---

#### 3.2 Inventory — `local/inventory` (Go)

The inventory bounded context manages SKUs, stock levels, reservations, restocks, and lot tracking. It is a **separate repository** at `/data/POS/local/inventory`.

#### Domain Events (`local/inventory/domain/events.go`)
| Event | Fields | Purpose |
|-------|--------|---------|
| `StockReserved` | ReservationID, SKU, Location, Quantity, DeviceID, Clock, OccurredAt | Stock reserved for a cart/sale |
| `StockConfirmed` | ReservationID, SKU, Location, Quantity, Clock, OccurredAt | Reservation confirmed (sale completed) |
| `StockReleased` | ReservationID, SKU, Location, Quantity, Clock, OccurredAt | Reservation released (cart abandoned) |
| `StockConflictFlagged` | SKU, Location, ConflictReport, Clock, OccurredAt | Conflict detected during sync |
| `StockRestocked` | SKU, Location, Quantity, DeviceID, Reason, Clock, OccurredAt | New stock received |
| `StockAdjusted` | SKU, Location, Quantity, DeviceID, Reason, Clock, OccurredAt | Manual stock adjustment |
| `StockBalanceSet` | SKU, Location, Quantity, DeviceID, Reason, Clock, OccurredAt | Balance set to absolute value |
| `StockTransferredOut` | TransferID, SKU, Location, Quantity, DeviceID, Reason, Clock, OccurredAt | Stock moved out |
| `StockTransferredIn` | TransferID, SKU, Location, Quantity, DeviceID, Reason, Clock, OccurredAt | Stock moved in |
| `StockReorderThresholdSet` | SKU, Location, Threshold, DeviceID, Reason, Clock, OccurredAt | Reorder point configured |
| `SKUKnownRegistered` | SKU, OccurredAt | SKU registered as known |
| `SKUKnownRetired` | SKU, OccurredAt | SKU retired |

#### Lot Events (D4)
| Event | Fields |
|-------|--------|
| `LotReceived` | LotID, SKU, Location, Received, ExpiresAt, SupplierLotCode, CostTotalMinor |
| `LotStatusChanged` | LotID, SKU, Location, NewStatus, Reason, Actor |
| `LotWrittenOff` | LotID, SKU, Location, Quantity, Reason, Actor |

#### Value Objects (`local/inventory/domain/valueobject/`)
| Type | Alias/Description |
|------|-------------------|
| `SKU` | Stock keeping unit identifier |
| `LocationID` | Physical location identifier |
| `Quantity` | `measure.Quantity` (int64 base units) |
| `ReservationID` | Reservation identifier |
| `DeviceID` | POS device identifier |
| `LogicalClock` | Logical clock for ordering |
| `Reason` | Human-readable reason |
| `ConflictReport` | Conflict details |
| `LotID` | Lot identifier |
| `LotStatus` | Lot status enum |

#### Errors (`local/inventory/domain/errors.go`)
| Error | Meaning |
|-------|---------|
| `ErrInsufficientStock` | Operation would drive availability below zero |
| `ErrDimensionLocked` | SKU dimension is locked (stock already exists) |

---

#### 3.3 Shopping Cart — `terminal` (Go)

The terminal bounded context handles POS cart operations. Key read model at `/data/POS/terminal/readmodel/cart.go`.

#### Cart Read Model
```go
type Line struct {
    Brand        string  `json:"brand,omitempty"`
    SKU          string  `json:"sku"`
    Name         string  `json:"name,omitempty"`
    VariantLabel string  `json:"variant_label,omitempty"`
    Quantity     int64   `json:"quantity"`
    UnitPrice    Amount  `json:"unit_price"`
    ListPrice    Amount  `json:"list_price"`
    LineTotal    Amount  `json:"line_total"`
    Reserved     bool    `json:"reserved"`
}

type Promotion struct {
    Code     string  `json:"code"`
    Discount Amount  `json:"discount"`
}

type Credit struct {
    Limit     Amount `json:"limit"`
    Balance   Amount `json:"balance"`
    OverLimit bool   `json:"over_limit"`
}

type Customer struct {
    ID            string   `json:"id"`
    Name          string   `json:"name,omitempty"`
    Status        string   `json:"status"`
    Phone         string   `json:"phone,omitempty"`
    Email         string   `json:"email,omitempty"`
    LoyaltyNumber string   `json:"loyalty_number,omitempty"`
    Credit        *Credit  `json:"credit,omitempty"`
}

type Cart struct {
    OrderID     string      `json:"order_id"`
    Label       string      `json:"label"`
    Status      string      `json:"status"`
    Phase       string      `json:"phase"`
    Currency    string      `json:"currency"`
    Customer    *Customer   `json:"customer,omitempty"`
    Lines       []Line      `json:"lines"`
    Promotions  []Promotion `json:"promotions"`
    LineCount   int         `json:"line_count"`
    ItemCount   int64       `json:"item_count"`
    Subtotal    Amount      `json:"subtotal"`
    Discount    Amount      `json:"discount"`
    Tax         Amount      `json:"tax"`
    GrandTotal  Amount      `json:"grand_total"`
    CanCheckout bool        `json:"can_checkout"`
    Issues      []CartIssue `json:"issues,omitempty"`
    Allowance   *Allowance  `json:"allowance,omitempty"`
}

func BuildCart(s port.CartSnapshot, label string, card *port.CustomerCard) Cart
```

**CanCheckout logic:**
```go
c.CanCheckout = (c.Phase == "open" || c.Phase == "held") && len(s.Lines) > 0 && s.GrandTotalMinor > 0
```

#### Cart Issue
```go
type CartIssue struct {
    Code      string `json:"code"`
    LineSKU   string `json:"sku,omitempty"`
    CartLevel bool   `json:"cart_level,omitempty"`
    Hint      string `json:"hint,omitempty"`
}
```

#### Checkout Result
```go
type CheckoutResult struct {
    OrderID      string   `json:"order_id"`
    Status       string   `json:"status"`
    Phase        string   `json:"phase"`
    Completed    bool     `json:"completed"`
    Due          Amount   `json:"due"`
    Tendered     Amount   `json:"tendered"`
    Change       Amount   `json:"change"`
    Steps        []string `json:"steps"`
    FailedStep   string   `json:"failed_step,omitempty"`
    UnknownStep  string   `json:"unknown_step,omitempty"`
    ErrorCode    string   `json:"error_code,omitempty"`
    ErrorMessage string   `json:"error_message,omitempty"`
}
```

#### Tab (held cart view)
```go
type Tab struct {
    OrderID     string `json:"order_id"`
    Label       string `json:"label"`
    Status      string `json:"status"`
    Phase       string `json:"phase"`
    LineCount   int    `json:"line_count"`
    ItemCount   int64  `json:"item_count"`
    GrandTotal  Amount `json:"grand_total"`
    HasCustomer bool   `json:"has_customer"`
}
```

---

## 4. System Architecture (Full Diagram)

```
┌──────────────────────────────────────────────────────────────────────┐
│                    PORTAL (SvelteKit 5 + TS)                          │
│  Port: 3000 (dev) / 3000 (prod)                                       │
│                                                                        │
│  Routes:                                                               │
│    GET  /                    Landing page                             │
│    GET  /create-storefront   Shop creation form                       │
│    GET  /dashboard/:shopId   Shop management dashboard (placeholder)   │
│                                                                        │
│  Client → server/sync via fetch()                                      │
│  Base URL: PUBLIC_SYNC_URL env var                                     │
└──────────────────────────────────────────────────────────────────────┘
                         │
                         │ HTTP/JSON (CORS-enabled)
                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 SERVER/SYNC (Go) — REQUIRED DEPENDENCY                │
│  Port: 8081                                                           │
│                                                                        │
│  Domain concepts:                                                     │
│    • ShopID — identifies a shop within a tenant                      │
│    • Stream — payment, ordering, inventory, treasury, catalog       │
│    • AcceptedEvent — immutable record of accepted events            │
│                                                                        │
│  Endpoints (must be implemented):                                     │
│    POST /v1/shops          → Create shop + provision credentials      │
│    GET  /v1/shops/:id      → Get shop status                          │
│    GET  /healthz           → Health check                             │
│                                                                        │
│  Database: Postgres                                                    │
│    Tables: shops, shop_dns_verification                               │
└──────────────────────────────────────────────────────────────────────┘
                         │
                         │ Event sync (pull/push over WebSocket/HTTP)
                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│   OTHER BOUNDED CONTEXTS (separate repos, reference only)             │
│                                                                        │
│  local/inventory  → SKUs, stock, reservations, restocks, lots        │
│  terminal         → Shopping cart, checkout, tabs, customers         │
│  desktop          → POS Qt/QML application                            │
│  storefront       → Public-facing website theme/catalog              │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Flow (End-to-End)

1. User opens `https://portal.example.com/`
2. Clicks "Create Storefront" → navigates to `/create-storefront`
3. Fills shop name, selects domain type (subdomain/custom)
4. Submits form → Portal calls `POST /v1/shops` on `server/sync`
5. `server/sync` validates, creates shop row, provisions credentials, returns `shop_id` + `storefront_url`
6. Portal shows success card with `storefront_url` and "Manage Your Shop" button
7. User clicks button → navigates to `/dashboard/{shop_id}`
8. Later: Desktop POS links to this `shop_id` via its own pairing flow (separate bounded context)
9. When POS sells, inventory events flow through `inventory` stream on `server/sync`
10. When POS completes checkout, ordering events flow through `ordering` stream

---

## 4. Complete TypeScript Interfaces

All interfaces live in `src/lib/sync-client.ts` and are shared between the portal and any consumer.

```typescript
// ============================================================================
// src/lib/sync-client.ts — Full source included below
// ============================================================================

const SYNC_URL = import.meta.env.PUBLIC_SYNC_URL || 'http://localhost:8081';

/**
 * Request body for creating a shop.
 */
export interface CreateShopRequest {
  /** Human-readable shop / organization name. Required. */
  name: string;
  /** 'subdomain' = myshop.portal.example.com, 'custom' = www.myshop.com */
  domain_type: 'subdomain' | 'custom';
  /** Required when domain_type === 'custom'. e.g. "www.myshop.com" */
  domain?: string;
}

/**
 * Response from POST /v1/shops.
 */
export interface CreateShopResponse {
  /** Unique shop identifier (UUID). Used in dashboard URL. */
  shop_id: string;
  /** Assigned subdomain (null if custom domain). */
  subdomain: string | null;
  /** Shop lifecycle status: pending_dns | linked | active | revoked */
  status: string;
  /** Full public URL of the storefront. */
  storefront_url: string;
}

/**
 * Response from GET /v1/shops/:id.
 */
export interface ShopStatus {
  /** Whether the shop is linked to a POS/owner. */
  linked: boolean;
  /** Full public URL of the storefront (null if not yet provisioned). */
  storefront_url: string | null;
  /** Shop ID (UUID). */
  shop_id: string | null;
}

/**
 * Standard error response from server/sync.
 */
export interface SyncApiError {
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

/**
 * Singleton HTTP client for server/sync.
 * All methods throw SyncApiError on non-2xx responses.
 */
export class SyncClient {
  private base: string;
  constructor(base: string = SYNC_URL) { this.base = base; }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as SyncApiError;
      throw new Error(`Sync API error: ${res.status} ${res.statusText} — ${body.error ?? 'unknown'}`);
    }
    return (await res.json()) as T;
  }

  async createShop(body: CreateShopRequest): Promise<CreateShopResponse> {
    return this.request<CreateShopResponse>('/v1/shops', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getShopStatus(shopId: string): Promise<ShopStatus> {
    return this.request<ShopStatus>(`/v1/shops/${shopId}`);
  }
}

export const syncClient = new SyncClient();
```

---

## 5. Complete API Contract (server/sync — to be implemented)

The Portal depends **only** on these three endpoints on `server/sync`. A developer implementing the Go side needs only these.

### Base URL
```
PUBLIC_SYNC_URL  (default: http://localhost:8081)
```

### CORS
`server/sync` must allow CORS from the Portal origin:
- `Access-Control-Allow-Origin: https://portal.example.com` (or `*` in dev)
- `Access-Control-Allow-Methods: GET, POST, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type`

### Health Check

**`GET /healthz`**
- **Purpose:** Portal status badge checks this to show "Sync server connected"
- **Auth:** None
- **Response (200):**
```json
{ "status": "ok", "service": "sync" }
```
- **Response (503):** Any non-200 means Portal shows "Sync server disconnected"

---

### Create Shop

**`POST /v1/shops`**

**Auth:** None (open registration for MVP)

**Request Body:**
```json
{
  "name": "string (required, 1-100 chars)",
  "domain_type": "subdomain | custom (required)",
  "domain": "string | null (required if domain_type=custom)"
}
```

**Validation Rules:**
| Field | Rule |
|-------|------|
| `name` | Required, 1–100 characters, trimmed |
| `domain_type` | Must be `"subdomain"` or `"custom"` |
| `domain` | Required if `domain_type === "custom"`; must be valid hostname format |

**Success Response (201):**
```json
{
  "shop_id": "shop-6ba1ccaa5b103687e540d92ea914a9f3",
  "subdomain": "wajahats-general-store",
  "status": "pending_dns",
  "storefront_url": "https://wajahats-general-store.portal.example.com"
}
```

**Error Responses:**
| Status | Body | Meaning |
|--------|------|---------|
| 400 | `{"error": "validation message", "code": "invalid_argument"}` | Bad input |
| 409 | `{"error": "subdomain already taken", "code": "already_exists"}` | Subdomain conflict |
| 500 | `{"error": "internal message", "code": "internal"}` | Server error |

---

### Get Shop Status

**`GET /v1/shops/:shop_id`**

**Auth:** None (open read for MVP)

**Path Params:**
- `shop_id` — UUID of the shop

**Success Response (200):**
```json
{
  "linked": true,
  "storefront_url": "https://wajahats-general-store.portal.example.com",
  "shop_id": "shop-6ba1ccaa5b103687e540d92ea914a9f3"
}
```

**Error Responses:**
| Status | Body | Meaning |
|--------|------|---------|
| 404 | `{"error": "shop not found", "code": "not_found"}` | Shop ID doesn't exist |
| 500 | `{"error": "internal message", "code": "internal"}` | Server error |

---

## 6. Complete Database Schema (server/sync Postgres)

Run these migrations on the `server/sync` Postgres database:

```sql
-- ============================================================================
-- Migration: 001_create_shops.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (length(trim(name)) >= 1 AND length(trim(name)) <= 100),
    subdomain TEXT UNIQUE,
    custom_domain TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending_dns'
        CHECK (status IN ('pending_dns', 'linked', 'active', 'revoked')),
    owner_installation_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shops_subdomain ON shops(subdomain);
CREATE INDEX IF NOT EXISTS idx_shops_custom_domain ON shops(custom_domain);
CREATE INDEX IF NOT EXISTS idx_shops_status ON shops(status);

COMMENT ON TABLE shops IS 'Provisioned storefronts created via Portal';
COMMENT ON COLUMN shops.owner_installation_id IS 'The desktop POS installation that owns/links this shop';

-- ============================================================================
-- Migration: 002_create_shop_dns_verification.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS shop_dns_verification (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    txt_record TEXT NOT NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shop_dns_verification_shop_id ON shop_dns_verification(shop_id);

COMMENT ON TABLE shop_dns_verification IS 'DNS TXT verification records for custom domains';
COMMENT ON COLUMN shop_dns_verification.txt_record IS 'The TXT record value the shop owner must add to their DNS zone';
```

### Go Model (server/sync)

```go
package model

import (
    "time"
    "github.com/google/uuid"
)

type Shop struct {
    ID                 uuid.UUID `json:"shop_id" db:"id"`
    Name               string    `json:"-" db:"name"`
    Subdomain          *string   `json:"subdomain" db:"subdomain"`
    CustomDomain       *string   `json:"-" db:"custom_domain"`
    Status             string    `json:"status" db:"status"` // pending_dns, linked, active, revoked
    OwnerInstallationID *uuid.UUID `json:"-" db:"owner_installation_id"`
    CreatedAt          time.Time `json:"-" db:"created_at"`
    UpdatedAt          time.Time `json:"-" db:"updated_at"`
}

// StorefrontURL computes the public URL from subdomain or custom domain
func (s *Shop) StorefrontURL(baseDomain string) string {
    if s.CustomDomain != nil && *s.CustomDomain != "" {
        return "https://" + *s.CustomDomain
    }
    if s.Subdomain != nil && *s.Subdomain != "" {
        return "https://" + *s.Subdomain + "." + baseDomain
    }
    return ""
}

type CreateShopRequest struct {
    Name        string  `json:"name" validate:"required,min=1,max=100"`
    DomainType  string  `json:"domain_type" validate:"required,oneof=subdomain custom"`
    Domain      *string `json:"domain"`
}

type CreateShopResponse struct {
    ShopID        string  `json:"shop_id"`
    Subdomain     *string `json:"subdomain"`
    Status        string  `json:"status"`
    StorefrontURL string  `json:"storefront_url"`
}

type ShopStatusResponse struct {
    Linked         bool    `json:"linked"`
    StorefrontURL  *string `json:"storefront_url"`
    ShopID         *string `json:"shop_id"`
}
```

### Go Handler Signatures (server/sync)

```go
package handlers

import (
    "net/http"
    "github.com/wajahatkanju/sync/model"
    "github.com/wajahatkanju/sync/store"
)

// POST /v1/shops
func CreateShop(w http.ResponseWriter, r *http.Request, store store.ShopStore) error

// GET /v1/shops/:shop_id
func GetShopStatus(w http.ResponseWriter, r *http.Request, store store.ShopStore) error

// GET /healthz
func Healthz(w http.ResponseWriter, r *http.Request) error
```

### Go Store Interface (server/sync)

```go
package store

import (
    "context"
    "github.com/wajahatkanju/sync/model"
    "github.com/google/uuid"
)

type ShopStore interface {
    CreateShop(ctx context.Context, shop *model.Shop) error
    GetShopByID(ctx context.Context, id uuid.UUID) (*model.Shop, error)
    GetShopBySubdomain(ctx context.Context, subdomain string) (*model.Shop, error)
    GetShopByCustomDomain(ctx context.Context, domain string) (*model.Shop, error)
    UpdateShopStatus(ctx context.Context, id uuid.UUID, status string) error
}
```

---

## 7. Complete Frontend Component Specifications

### 7.1 Root Layout (`src/routes/+layout.svelte`)

**Props:** None (uses `$props()` for `children`)

**Structure:**
```
<nav class="nav">
  <div class="nav-brand">Portal</div>
  <a href="/" class="nav-link">Create Storefront</a>
  <a href="/dashboard" class="nav-link">My Shops</a>
</nav>
<main class="main">{@render children()}</main>
```

**CSS:** Sticky nav, dark background (`#0f172a`), links with hover underline (`#22d3ee`).

---

### 7.2 Landing Page (`src/routes/+page.svelte`)

**Props:** None

**Structure:**
```
<section class="hero">
  <div class="hero-content">
    <h1>Get your shop online in minutes.</h1>
    <p>Connect your POS to a storefront...</p>
    <div class="hero-actions">
      <a href="/create-storefront" class="btn-primary">Create Storefront</a>
      <a href="/dashboard" class="btn-secondary">Already have a shop?</a>
    </div>
    <div class="hero-status">
      <span class="status-dot"></span>
      <span class="status-text">Sync server connected</span>
    </div>
  </div>
</section>
```

**Status badge logic:**
- Green dot + "Sync server connected" when `GET /healthz` returns 200
- Red dot + "Sync server disconnected" on error
- Checked on mount, polled every 30 seconds

---

### 7.3 Create Storefront Page (`src/routes/create-storefront/+page.svelte`)

**Props:** None

**Reactive State:**
```ts
let name = ''
let domainType: 'subdomain' | 'custom' = 'subdomain'
let customDomain = ''
let loading = false
let error: string | null = null
let shopId: string | null = null
let storefrontUrl: string | null = null
```

**Form Fields:**
| Field | Type | Validation | Conditional |
|-------|------|------------|-------------|
| Shop / Organization Name | text input | Required, 1-100 chars | Always |
| Domain Type | radio group | Required (`subdomain`/`custom`) | Always |
| Custom Domain | text input | Required if custom | Only when `domainType === 'custom'` |

**Submit Handler:**
1. Prevent default
2. Clear error
3. Set loading = true
4. Build `CreateShopRequest` body
5. Call `syncClient.createShop(body)`
6. On success: set `shopId`, `storefrontUrl` from response
7. On error: set `error` message
8. Finally: loading = false

**Success State:**
- Shows success card with storefront URL
- "Manage Your Shop" button navigates to `/dashboard/{shopId}`
- "Create Another" link navigates to `/`

---

### 7.4 Dashboard Page (`src/routes/dashboard/[shopId]/+page.svelte`)

**Status:** Placeholder (Phase 2)

**Props:** `shopId` from URL param

**Structure:**
```
<section class="dashboard">
  <h1>Shop Dashboard</h1>
  <p>Shop ID: {shopId}</p>
  <div class="status-card">
    <h3>Storefront</h3>
    <p>Coming soon — edit catalog, theme, and domain settings.</p>
  </div>
</section>
```

---

## 8. Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PUBLIC_SYNC_URL` | No | `http://localhost:8081` | Base URL of server/sync backend |
| `PORT` | No | `3000` | Dev server port (Vite) |

**`.env.example`:**
```env
PUBLIC_SYNC_URL=http://localhost:8081
PORT=3000
```

Copy `.env.example` → `.env` for local development.

---

## 9. Deployment

### Docker (standalone)
```bash
cd /data/POS/server/portal
docker-compose up -d
```

**`docker-compose.yml`:**
```yaml
version: '3.8'
services:
  portal:
    build: .
    ports:
      - "3000:3000"
    environment:
      - PUBLIC_SYNC_URL=${PUBLIC_SYNC_URL:-http://sync:8081}
    depends_on:
      - sync
  sync:
    image: pos-sync:latest
    ports:
      - "8081:8081"
    environment:
      - SYNC_ADDR=:8081
```

### Dockerfile (multi-stage)
```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.svelte-kit ./ .svelte-kit
COPY --from=builder /app/build ./build
COPY --from=builder /app/package.json ./
EXPOSE 3000
CMD ["node", ".svelte-kit/inline"]
```

### Local Development
```bash
cd /data/POS/server/portal
npm install
npm run dev        # Starts Vite dev server on :5173
npm run build      # Production build
npm run preview    # Preview production build
npm run check      # TypeScript + Svelte type check
```

---

## 10. CI/CD

GitHub Actions workflow (`.github/workflows/ci.yml`):

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: npm ci
      - run: npm run check
      - run: npm run build
      - name: Deploy to VPS
        run: bash deploy/vps-release.sh "${{ github.sha }}"
```

### Deploy Script (`deploy/vps-release.sh`)
```bash
#!/usr/bin/env bash
set -euo pipefail

SHA="${1:-}"
VPS_DEPLOY_HOST="${VPS_DEPLOY_HOST:-root@212.85.25.112}"

# Build image, push to registry, SSH into VPS, docker-compose pull & up
# Portal runs on :3000, sync on :8081
```

---

## 11. Testing Strategy

| Layer | Tool | What |
|-------|------|------|
| TypeScript types | `svelte-check` | `npm run check` |
| Build | Vite | `npm run build` |
| Unit tests | (deferred) | Vitest not installed yet |
| E2E | (deferred) | Playwright not installed yet |
| Manual | Browser | Open `localhost:5173`, create shop, verify success card |

### Manual Test Checklist
1. [ ] Landing page loads with hero and CTA
2. [ ] Status badge shows sync server state (green/red)
3. [ ] Create storefront form renders all fields
4. [ ] Custom domain field appears only when "custom" selected
5. [ ] Form validation: empty name → error
6. [ ] Form submission → success card with storefront URL
7. [ ] "Manage Your Shop" → navigates to `/dashboard/{shopId}`
8. [ ] Build passes: `npm run build` exits 0

---

## 12. Error Handling Standards

### Frontend
- All API errors caught in `try/catch`, displayed in `.error-banner`
- Loading state disables submit button during requests
- Network errors show generic message: "Failed to create storefront."

### Backend (server/sync)
- All errors return JSON: `{"error": "message", "code": "code"}`
- Validation errors → 400 + `code: "invalid_argument"`
- Not found → 404 + `code: "not_found"`
- Conflict → 409 + `code: "already_exists"`
- Server errors → 500 + `code: "internal"`

---

## 13. File-by-File Inventory (Everything in this repo)

```
/data/POS/server/portal/
├── .env.example                  # Environment variables template
├── .gitignore                    # Node, build, env ignores
├── Dockerfile                    # Multi-stage Node build
├── docker-compose.yml            # Standalone + sync dependency
├── package.json                  # SvelteKit deps + scripts
├── tsconfig.json                 # TypeScript config
├── vite.config.ts                # Vite + SvelteKit plugin
├── PORTAL_DOCS.md                # This document
├── README.md                     # Auto-generated by SvelteKit
├── static/
│   ├── favicon.svg
│   └── robots.txt
├── src/
│   ├── app.d.ts                  # Global type declarations
│   ├── app.html                  # HTML shell
│   ├── lib/
│   │   ├── index.ts              # Barrel export
│   │   ├── assets/
│   │   │   └── favicon.svg
│   │   └── sync-client.ts        # Typed API client (full source above)
│   └── routes/
│       ├── +layout.svelte        # Root layout with nav
│       ├── +page.svelte          # Landing page
│       └── create-storefront/
│           └── +page.svelte      # Shop creation form
```

---

## 14. Git

| Field | Value |
|-------|-------|
| Remote | `git@github.com:WajahatKanju/Portal.git` |
| Branch | `main` |
| Latest commit | `e94920e` — docs: complete self-contained architecture specification |

---

## 15. Immediate Next Steps (Ordered)

1. **Implement `POST /v1/shops` and `GET /v1/shops/:id` on `server/sync`** — Portal form will fail until these exist
2. **Add `shops` and `shop_dns_verification` tables to `server/sync` Postgres**
3. **Add CORS to `server/sync`** allowing Portal origin
4. **Test end-to-end:** Portal creates shop → sync provisions it → desktop POS links to it
5. **Dashboard page** (`/dashboard/:shopId`) — view shop settings, domain status
6. **Storefront editor** — basic catalog/pages management (Phase 2)

---

## 16. Who Can Work On This

Any developer with:
- TypeScript / SvelteKit experience (or willing to learn — SvelteKit is approachable)
- Basic Docker knowledge
- Access to `server/sync` Postgres database (for the API implementation)

No knowledge of the desktop POS, terminal, Go local bounded contexts, or Shopify is required. All external bounded context shapes (inventory, cart, shop connection) are documented in Section 3 of this file.
