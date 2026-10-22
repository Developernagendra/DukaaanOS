# DukaanOS — Har Dukaan Ka Apna Digital System 🏪

**DukaanOS** is a production-oriented, multi-tenant shop management platform engineered for Indian Kirana and retail stores. It provides seamless POS billing, inventory management, Udhaar khata (digital credit ledger), purchase management, supplier accounts, expense tracking, and real-time business reports.

---

## 🛠️ Technology Stack

- **Frontend**: React 18 + Vite + TypeScript, Tailwind CSS, Lucide Icons, React Router v6, React Hook Form + Zod, Bilingual i18n (English / हिंदी)
- **Backend**: Node.js + Express.js + TypeScript, Prisma ORM, PostgreSQL 16
- **Security & Multi-Tenancy**: Tenant-isolated middleware, JWT auth, bcrypt password hashing, HTTP-only cookies, Rate limiting, Audit logging

---

## 🚀 Quick Start Guide (macOS)

### 1. Prerequisites
- **Node.js**: v20+ (current system: v26.10.0)
- **PostgreSQL**: PostgreSQL 16 (Installed and managed via Homebrew)

### 2. Start PostgreSQL Service
```bash
/opt/homebrew/bin/brew services start postgresql@16
```

### 3. Setup Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npx prisma db push
npm run prisma:seed    # Seeds realistic test Kirana store (Sharma Kirana Store)
npm test               # Runs all 10 integration and security tests
npm run dev            # Starts backend on http://localhost:5001
```

### 4. Setup Frontend (`Client/`)
```bash
cd Client
npm install
npm run build          # Builds production bundle
npm run dev            # Starts Vite dev server (http://localhost:5174 or 5173)
```

---

## 🧪 Test Credentials (Development Fixture)

| Role | Name | Phone / Login | Password | Access |
|---|---|---|---|---|
| **Shop Owner** | Ramesh Sharma | `9876543210` | `password123` | Full access (Sharma Kirana Store) |
| **Cashier Staff** | Mohan Kumar | `9876543212` | `cashierpassword` | Billing / POS only |

---

## 🔒 Security & Multi-Tenant Isolation
- Every API endpoint is tenant-scoped via the `requireShopAccess` middleware.
- Cross-tenant access is explicitly blocked and verified with automated test suites (`server/src/tests/phase1.test.ts` & `phase2.test.ts`).
- Floating-point arithmetic is forbidden for financial calculations; high-precision `Decimal(12, 2)` types are used in PostgreSQL.

---

## 📦 Phase 2 API Endpoints

### Products (`/api/v1/products`)
- `GET /api/v1/products`: List products with pagination, search (name, SKU, barcode), category, and status filters (`in_stock`, `low_stock`, `out_of_stock`, `archived`)
- `POST /api/v1/products`: Create product; automatically generates `OPENING_STOCK` movement if `openingStock > 0`
- `GET /api/v1/products/:id`: Product detail with stock movements and valuation
- `PATCH /api/v1/products/:id`: Update product attributes (SKU & barcode unique checks)
- `DELETE /api/v1/products/:id`: Safe soft-delete / archival (`isActive: false`)

### Categories (`/api/v1/categories`)
- `GET /api/v1/categories`: List shop categories with active product count
- `POST /api/v1/categories`: Create category (case-insensitive duplicate protection per shop)
- `PATCH /api/v1/categories/:id`: Update category
- `DELETE /api/v1/categories/:id`: Safe delete (rejects if active products are assigned)

### Inventory (`/api/v1/inventory`)
- `GET /api/v1/inventory`: Inventory overview with total stock valuation, in-stock count, low-stock count, and out-of-stock count
- `GET /api/v1/inventory/movements`: Immutable stock movement audit ledger
- `POST /api/v1/inventory/adjustments`: Transactional stock adjustments (`ADD`, `REDUCE`, `DAMAGED_EXPIRED`, `SET_COUNT`) with mandatory reason and strict negative-stock prevention

---

## 🧪 Automated Test Suite (28 Tests Passing)

Execute the full integration test suite:
```bash
cd server
npm test
```
**Test coverage highlights:**
1. Health check & database connection
2. User registration, authentication, & JWT session validation
3. Cross-tenant isolation verification (403 Forbidden when accessing another shop's resources)
4. Product creation with atomic `OPENING_STOCK` movement
5. Per-shop unique SKU and unique barcode enforcement
6. Negative price rejection & validation
7. Case-insensitive category duplicate rejection & safe deletion prevention
8. Stock increase (`ADD`) & damaged/expired stock deduction (`DAMAGED_EXPIRED`)
9. **Strict Negative Stock Rejection** (rejects adjustments resulting in negative balance)
10. Mandatory reason requirement for all inventory adjustments
11. Accurate real-time inventory valuation calculation

