# DukaanOS k6 Load Testing Suite (Staging Only)

> **Warning:** Run these scripts **only against an isolated staging environment** backed by synthetic test data — never against production.

## Prerequisites
Install k6 (`brew install k6` on macOS or see https://k6.io/docs/get-started/installation/).

## Scripts Mapped to Real DukaanOS Routes
- `auth.k6.js` — `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `shopkeeper_and_marketplace.k6.js` — `/api/v1/marketplace/home`, `/api/v1/marketplace/featured-shops`, `/api/v1/marketplace/products`, `/api/v1/reports/dashboard`, `/api/v1/products`, `/api/v1/inventory`, `/api/v1/shops/:id/orders`
- `pos.k6.js` — `GET /api/v1/pos/products` (and opt-in `POST /api/v1/sales` with `ENABLE_WRITES=true`)
- `admin.k6.js` — `/api/v1/founder/dashboard/overview`, `/api/v1/founder/moderation/overview`, `/api/v1/founder/featured-shops`

## Progressive Runs
```bash
# 1. Marketplace + Shopkeeper ramp up to 1,000 VUs
k6 run -e BASE_URL=https://staging-api.example.com -e PEAK_VUS=1000 \
  -e TEST_SHOP_ID=<syntheticShopId> -e TEST_AUTH_TOKEN=<syntheticJwt> \
  load-tests/shopkeeper_and_marketplace.k6.js

# 2. Auth burst (watch rate-limiter thresholds!)
k6 run -e BASE_URL=https://staging-api.example.com -e TARGET_VUS=50 \
  -e TEST_USER_IDENTIFIER=<phoneOrEmail> -e TEST_USER_PASSWORD=<pass> \
  load-tests/auth.k6.js

# 3. Admin dashboard
k6 run -e BASE_URL=https://staging-api.example.com -e TEST_FOUNDER_TOKEN=<founderJwt> \
  load-tests/admin.k6.js

# 4. POS billing (read-only by default; add ENABLE_WRITES=true only on staging)
k6 run -e BASE_URL=https://staging-api.example.com -e TEST_SHOP_ID=<id> \
  -e TEST_AUTH_TOKEN=<jwt> load-tests/pos.k6.js
```

## Notes for Render + MongoDB Atlas + Vercel
- Ensure `TRUST_PROXY_HOPS=1` (or `NODE_ENV=production`) on Render so `express-rate-limit` tracks real client IPs behind Render's proxy.
- Single Render instance holds in-memory Socket.IO rooms and in-memory TTL caches. For **multiple Render instances**, add Redis (`@socket.io/redis-adapter`, shared rate-limit store, and cache invalidation pub/sub).
- Ensure MongoDB Atlas cluster is **M10+** (dedicated RAM/IOPS/connection limit) before attempting 1,000 concurrent authenticated sessions.
