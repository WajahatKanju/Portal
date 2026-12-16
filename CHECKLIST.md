# Portal checklist

Legend: `[x]` done and verified, `[~]` done but not fully verified or has a known limit, `[ ]` not done.
Updated 2026-12-16. Nothing here is committed or deployed yet. The wider scope and decisions live in `../PORTAL_CHECKLIST.md`.

---

## Done

### Sign-in and session
- [x] A signed-in owner is sent away from `/login`, `/register` and `/recover` to My Shops. The post-login redirect can never land on those pages.
- [x] A slow or failing sign-in service no longer throws the owner out. A recent answer is cached for 20 seconds. A cookie vouched for in the last 10 minutes stays signed in. If the service can't answer, the portal shows a "busy, retrying" page instead of redirecting to login. An explicit "not signed in" still signs out at once.
- [x] "Keep me signed in for 24 hours" checkbox on login (mock IAM: 24h with it, 8h without). It only appears when the portal is built with `PUBLIC_IAM_REMEMBER=1`.
- [x] Tests for the redirects, the outage handling, the session lifetime and the sign-in request.

### Sync status badge
- [x] The badge asks the portal's own server (`/api/sync-health`), which reads `SYNC_INTERNAL_URL` (or `PUBLIC_SYNC_URL`) at run time. No address is baked into the browser bundle.
- [x] Test for the endpoint.

### Products (read)
- [x] The Products page shows the product list each till reports: name, category, code, cost, price, stock and low-stock level.
- [x] One product per code, merged across shops, with a shelf per shop.
- [x] Cost is hidden from people without `money.view`.
- [x] "Shelves as your till last reported: …" freshness line, and a plain-words banner when the list can't be loaded.
- [x] Low, sold out and in-stock agree with the till.

### Products (change)
- [x] Edit price, cost, low-stock level, name and category. Only real differences are sent.
- [x] Add a delivery (restock). Repeating the order never adds twice.
- [x] Fix a stock count, with a reason.
- [x] Add a product: one order creates it, prices it, stocks it and publishes it. Category defaults to `General`.
- [x] Orders go out in order and stop at the first refusal, saying how many already went.
- [x] Photos, batches and expiry, history and size options were removed from the pages because the till doesn't report them.
- [x] Tests for the feed, the order builder and the page loaders and actions.

### Control (from the earlier work)
- [x] Control page: per-kind forms, one till, one shop or the whole business, history and outcomes, till list and audit journal.
- [x] Signed orders through Platform, relayed by Sync, applied by the till in order, with outcomes reported back.

### Platform, Sync and till changes that support the portal
- [x] Platform: `shop_catalogs` table (migration `0015`), `POST /v1/internal/control/catalog`, owner read `GET /v1/shops/{id}/catalog`.
- [x] Platform's list of allowed order kinds now matches the till's (`inventory.set_reorder_threshold` was missing).
- [x] New kinds: `catalog.update_sku_cost`, `inventory.restock`, `catalog.quick_add_product`. Renaming a published product now works.
- [x] Sync: `POST /v1/sync/control/catalog` stamps the till's own identity.
- [x] Till: sends its product list when it changes, after an applied order, and every five minutes.
- [x] A command that fails temporarily 30 times is refused (`gave_up`), so it can't block the queue.
- [x] Edge configs (`Caddyfile.edge`, `Caddyfile.iam`) route `/v1/shops/*/catalog`.
- [x] Demo script: one front door on port 18182 by default, production portal build, rebuild when its settings change, ports and container name configurable.

### Verified
- [x] Portal: `svelte-check` 0 errors, 652 tests pass.
- [x] End to end on a separate demo copy: price, cost, name, delivery, count and add-product all reached the real till and showed back in the catalog in about 12 seconds.

---

## Remaining

### Needs a decision or someone else's repository
- [ ] **Real IAM support for the 24-hour session.** IAM rejects unknown fields and session length is a business setting, so `PUBLIC_IAM_REMEMBER=1` must stay off in production until IAM accepts a per-login option.
- [ ] Set `SYNC_INTERNAL_URL` in production.
- [ ] Deploy items: Platform migration `0015`, control signing seed and relay key env vars, the `FOUNDATION_REPO_SSH_KEY` CI secret, and the Caddy edits.
- [ ] Commit, push and release (nothing is committed).

### Verification still owed
- [ ] Click through the portal in a browser. All checks so far were against the running stack with curl and tests. The "Sync server connected" badge has not been seen on screen.
- [ ] Real `docker build` of Platform.
- [ ] `--gui` mode of the demo script (desktop app on the demo data) is experimental and unverified.
- [ ] Sync `TestShopFeedProjectionAndSnapshot` was already failing before this work and still fails.

### Products gaps
- [ ] The low-stock level is only known exactly for items that are low now. For the rest the portal infers a level that agrees with "not low".
- [ ] Products lag the till by up to about 30 seconds.
- [ ] No variants or size options, photos, batches or expiry, or per-product history, because the till doesn't report them.
- [ ] No archive, unpublish or delete from the portal.
- [ ] No barcode aliases, brands or units editing.
- [ ] No bulk edit, CSV import or export.
- [ ] Add product creates one product with one variant and one code.
- [ ] A rename of a published product briefly takes it off sale on the till.
- [ ] Platform and the till each keep their own list of allowed order kinds, kept in step by hand. A test that compares them is not written.

### Portal screens that don't exist yet
- [ ] Customers (list, credit, balances).
- [ ] Expenses.
- [ ] Purchasing and suppliers.
- [ ] Staff and PINs as a proper form (today only through the raw Control page).
- [ ] Shop settings and policy editor beyond the presets.
- [ ] Reports: profit and cost of goods, per-staff activity.
- [ ] Storefront management (out of scope for now).
- [ ] Non-owner logins (out of scope for now).

### Control plane, not built
- [ ] Automatic discovery of a LAN controller (mDNS).
- [ ] Automatic failover when a LAN controller dies.
- [ ] The LAN controller listener lives in the desktop library (`libterminal`), not in `terminal-host`.
- [ ] Control status is not shown in `local.cloud_link.status`.
