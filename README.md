# DukaanOS — Har Dukaan Ka Apna Digital System 🏪

**DukaanOS** is an enterprise-grade, multi-tenant SaaS management platform engineered specifically for Indian Kirana, grocery, and general retail stores. It provides end-to-end POS billing, real-time inventory management, digital Udhaar Khata (credit ledger), supplier management, stock purchase logging, daily business expenses tracking, analytics reports, staff RBAC management, and bilingual localization (English / हिंदी).

---

## 🛠️ Technology Stack

- **Frontend**: React 18, Vite 5, TypeScript 5, Tailwind CSS, Lucide Icons, React Router v6, Recharts, Bilingual i18n (English / हिंदी).
- **Backend**: Node.js, Express.js, TypeScript 5, Mongoose 8/9, MongoDB (Atlas or Local Replica Set).
- **Database & Architecture**: MongoDB with Mongoose schemas, strict validation, compound indexes, references, and `Decimal128` financial precision.
- **Transactions & Isolation**: Multi-document ACID transactions with replica set detection (`withTransaction`), server-enforced multi-tenant isolation, RBAC middleware.
- **Testing & Quality Assurance**: Vitest, Supertest, 112 comprehensive integration tests across 8 test suites running on dedicated isolated test database.

---

## 🚀 Quick Start Guide (macOS)

### 1. Prerequisites
- **Node.js**: v20+
- **MongoDB**: MongoDB 7+ (Local Replica Set or MongoDB Atlas)

### 2. Start MongoDB Replica Set (Local)
For local development supporting multi-document transactions:
```bash
# Ensure mongod is running with replica set enabled (e.g. replSetName: "rs0")
brew services start mongodb-community
# Initiate replica set if not already initiated
mongosh --eval "rs.status().ok || rs.initiate()"
```

### 3. Setup Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npm run build                # Compiles TypeScript (tsc) to dist/
npm test                     # Runs all 112 integration and security tests
npm run dev                  # Starts backend on http://localhost:5001
```

### 4. Setup Frontend (`Client/`)
```bash
cd Client
cp .env.example .env
npm install
npm run build                # Builds production bundle (tsc && vite build)
npm run dev                  # Starts Vite dev server (http://localhost:5173)
```

---

## 🔐 Account Management & Provisioning

- **Real Merchant Registration**: Shop owners register directly via the web UI (`/register`) or API (`POST /api/v1/auth/register`). Each registration atomically initializes the user profile, secure hashed password, and isolated store tenant.
- **Founder SuperAdmin Provisioning**: Platform administrators are provisioned via CLI:
  ```bash
  npm run founder:provision -- "<phone>" "<email>" "<name>" "<password>"
  ```
  or by setting the corresponding environment variables (`FOUNDER_PHONE`, `FOUNDER_EMAIL`, `FOUNDER_NAME`, `FOUNDER_PASSWORD`). No hardcoded or demo credentials exist in the system.

---

## 🔒 Security & Multi-Tenant Isolation
- **Server-Side Tenant Scoping**: Every API endpoint scopes queries to `req.shop.id` determined server-side from authenticated session. Client-supplied shop IDs in query/body parameters are never trusted for authorization.
- **Server-Enforced RBAC**: 6 distinct roles (`OWNER`, `MANAGER`, `CASHIER`, `STAFF`, `INVENTORY_STAFF`, `REPORTS_VIEWER`) with fine-grained action permissions.
- **Last-Owner Protection**: Shop owners cannot remove or suspend themselves if they are the last active owner.
- **Decimal-Safe Financial Arithmetic**: Floating-point arithmetic is forbidden; high-precision BSON `Decimal128` representations are used in MongoDB and integer paise calculations in business logic.
- **Automated Audit Trail**: Append-only audit logs record every sensitive staff, sales, ledger, and inventory change.
- **Automated Backup & Recovery**: Compressed MongoDB archives (`mongodump --gzip`) with SHA-256 verification via `server/scripts/backup-mongo.sh` and `server/scripts/restore-mongo.sh`.

---

## 📦 Complete API Architecture (`/api/v1`)

### 1. Authentication & Tenant Context (`/api/v1/auth`, `/api/v1/shops`)
- `POST /api/v1/auth/register`: Atomic registration of shop owner and store profile.
- `POST /api/v1/auth/login`: Phone/password authentication with rate-limiting protection.
- `GET /api/v1/auth/me`: Current user profile, memberships, and active role.
- `POST /api/v1/auth/logout`: Invalidate session.
- `GET /api/v1/shops`: User's authorized shops.
- `PATCH /api/v1/shops/:id`: Update shop settings (GST, address, legal name, invoice prefix).

### 2. Products & Categories (`/api/v1/products`, `/api/v1/categories`)
- `GET /api/v1/products`: List products with pagination, search, category, and stock filters.
- `POST /api/v1/products`: Create product with atomic `OPENING_STOCK` movement.
- `GET /api/v1/products/:id`: Product detail with historical valuation.
- `PATCH /api/v1/products/:id`: Update product attributes (SKU/barcode uniqueness enforced).
- `DELETE /api/v1/products/:id`: Safe archival (`isActive: false`).
- `GET /api/v1/categories`, `POST`, `PATCH`, `DELETE`: Category CRUD with product assignment safeguards.

### 3. Inventory Register (`/api/v1/inventory`)
- `GET /api/v1/inventory`: Overview with total valuation at purchase cost and retail value.
- `GET /api/v1/inventory/movements`: Immutable stock movement audit ledger.
- `POST /api/v1/inventory/adjustments`: Transactional stock adjustments (`ADD`, `REDUCE`, `DAMAGED_EXPIRED`, `SET_COUNT`) with mandatory reason and strict negative-stock prevention.

### 4. POS Billing & Sales (`/api/v1/pos`, `/api/v1/sales`)
- `GET /api/v1/pos/products`: High-speed product lookup for fast POS checkout.
- `POST /api/v1/sales`: Atomic serializable checkout transaction:
  - Recalculates subtotal, discounts, GST, and grand total on backend.
  - Verifies and deducts stock atomically; logs `SALE_OUT` movements.
  - Generates sequential invoice number (`INV-1`, `INV-2`).
  - Supports `CASH`, `UPI` (with cashier transaction reference), `CREDIT` (Udhaar), and `SPLIT`.
  - Guaranteed idempotency protection using `idempotencyKey`.
- `GET /api/v1/sales`, `GET /:id`, `GET /:id/receipt`: Sales history and receipt payload.
- `POST /api/v1/sales/:id/cancel`: Safe cancellation restoring stock via `RETURN_IN` and reversing customer Udhaar.

### 5. Customers & Udhaar Khata (`/api/v1/customers`, `/api/v1/khata`)
- `GET /api/v1/customers`, `POST`, `PATCH`, `GET /:id`: Customer directory and credit limits.
- `GET /api/v1/customers/:id/ledger`: Immutable Udhaar ledger transactions.
- `POST /api/v1/customers/:id/payments`: Record partial or full payment collections (reduces customer debt without double-counting as sales revenue).
- `GET /api/v1/khata/overview`: Market credit totals, customer balances, and debtor summaries.

### 6. Suppliers & Purchases (`/api/v1/suppliers`, `/api/v1/purchases`)
- `GET /api/v1/suppliers`, `POST`, `PATCH`: Wholesale vendor directory and payable balances.
- `POST /api/v1/suppliers/:id/payments`: Settle supplier payables (updates ledger without double-counting as operating expense).
- `POST /api/v1/purchases`: Record stock purchase invoices, atomically update product purchase costs and stock levels.
- `POST /api/v1/purchases/:id/cancel`: Cancel purchase bill and reverse inventory and debt.

### 7. Daily Expenses (`/api/v1/expenses`)
- `GET /api/v1/expenses`, `POST`, `PATCH`, `DELETE`: Track rent, electricity, salaries, transport, repairs, and daily shop overheads.
- `GET /api/v1/expenses/summary`: Aggregated expenses by time period and category.

### 8. Dashboard & Reports (`/api/v1/reports`)
- `GET /api/v1/reports/dashboard`: Real-time P&L summary, estimated COGS, gross margin, operating result, cash collected, and low-stock alerts.
- `GET /api/v1/reports/sales`, `/products`, `/inventory`, `/customers`, `/suppliers`, `/expenses`: In-depth breakdown over custom periods.
- `GET /api/v1/reports/*/export`: Sanitized CSV exports with spreadsheet formula injection protection.

### 9. Staff Management & RBAC (`/api/v1/staff`)
- `GET /api/v1/staff`: List shop staff members with roles and activity stats.
- `GET /api/v1/staff/roles`: Available role definitions and permission matrix.
- `POST /api/v1/staff`: Add staff member with hashed temporary credentials.
- `PATCH /api/v1/staff/:id/role`: Update staff role.
- `PATCH /api/v1/staff/:id/status`: Suspend or reactivate staff member (suspended staff immediately lose access).
- `DELETE /api/v1/staff/:id`: Remove staff member with last-owner protection.

---

## 🧪 Automated Test Suites (112 Tests Passing)

Execute the full integration test suite:
```bash
cd server
npm test
```

| Suite | Description | Tests | Status |
| :--- | :--- | :---: | :---: |
| [`phase1.test.ts`](server/src/tests/phase1.test.ts) | Authentication, Shop Onboarding & Cross-Tenant Isolation | 10 | ✅ PASS |
| [`phase2.test.ts`](server/src/tests/phase2.test.ts) | Products, Categories, Stock Movements & Valuation | 18 | ✅ PASS |
| [`phase3.test.ts`](server/src/tests/phase3.test.ts) | POS Billing, Checkout, Payments, Receipts & Cancellation | 12 | ✅ PASS |
| [`phase4.test.ts`](server/src/tests/phase4.test.ts) | Customers, Udhaar Khata, Collections & Credit Limits | 15 | ✅ PASS |
| [`phase5.test.ts`](server/src/tests/phase5.test.ts) | Suppliers, Stock Purchases, Payables & Daily Expenses | 18 | ✅ PASS |
| [`phase6.test.ts`](server/src/tests/phase6.test.ts) | Main Dashboard, Analytics, COGS, P&L & CSV Exports | 14 | ✅ PASS |
| [`phase7.test.ts`](server/src/tests/phase7.test.ts) | Staff Management, RBAC, Last-Owner Protection & Settings | 12 | ✅ PASS |
| [`phase8.test.ts`](server/src/tests/phase8.test.ts) | Idempotency, Concurrency, Financial Audits & Security | 13 | ✅ PASS |
| **Total** | **Comprehensive Integration Test Suite** | **112** | **100% PASS** |

---

## 🛡️ Disaster Recovery & Backup Runbook

Automated MongoDB backup and restore scripts are located in `server/scripts/`:
- `backup-mongo.sh`: Creates compressed MongoDB archive (`mongodump --gzip`), calculates SHA-256 checksum, and enforces retention.
- `restore-mongo.sh`: Validates SHA-256 checksum, targets an explicit MongoDB URI, and restores cleanly (`mongorestore --gzip`).
- `verify-mongo-recovery.sh`: Automated disaster recovery verification drill that takes a live backup, restores into an isolated database, validates collection and document counts, and cleans up.

Run the recovery drill:
```bash
./server/scripts/verify-mongo-recovery.sh
```
