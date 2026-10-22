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
- Cross-tenant access is explicitly blocked and verified with automated test suites (`server/src/tests/phase1.test.ts`).
- Floating-point arithmetic is forbidden for financial calculations; high-precision `Decimal(12, 2)` types are used in PostgreSQL.
