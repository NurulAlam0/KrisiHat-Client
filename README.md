
## Project Name

**KrishiHaat**

## Purpose

KrishiHaat is a full-stack, role-based farm-to-home harvest pre-order platform. Verified farmer groups (operators) list upcoming harvests as batches, and city buyers pre-order quantities in kilograms and pay online. Admins manage crop master data, verify operators, and monitor platform analytics. A Gemini-powered AI assistant helps buyers and operators discover relevant harvest batches.

The platform removes middlemen so farmers get fair prices and buyers get fresh, traceable produce straight from the source — with payment before harvest so operators know demand in advance.

---

## Live URL

**Not yet deployed.**

Frontend and backend currently run locally:
- Client: `http://localhost:3000`
- Server: `http://localhost:5000`

To meet Assignment 10 deployment requirements, deploy frontend and backend to production (e.g. Vercel / Railway / Render), add the production domain to BetterAuth trusted origins and server CORS allowed origins, and point SSLCommerz `success_url`, `fail_url`, `cancel_url` to the deployed server.

---

## Admin & Test Credentials

| Account | Email | Role | Status | Password |
|---------|-------|------|--------|----------|
| Admin | `admin@krishihat.example` | Admin | Verified | Set via `/register` or `/forgot-password` |
| Operator | `rahim@greenfield.example` | Operator | Verified | Set via `/register` or `/forgot-password` |
| Operator | `joya@riverdelight.example` | Operator | Verified | Set via `/register` or `/forgot-password` |
| Buyer | Register at `/register` | User | Active | Set during registration |

> Seeded accounts are created without passwords. Use the `/register` page (or `/forgot-password` flow) to set a password before first login.

---

## Key Features

| Feature | Description |
|---------|-------------|
| **Role-based access** | Buyer (User), Operator, Admin with separate dashboards |
| **Authentication** | BetterAuth (email/password + Google OAuth), JWT Bearer tokens |
| **Crop master data** | Admin CRUD for crops (name, category, season, image, active/inactive) |
| **Harvest batches** | Verified operators create batches (crop, district, harvest date, kg, price, min order, delivery charge) |
| **Pre-order flow** | Buyers order N kg, server calculates total, initiates payment |
| **Payment** | SSLCommerz sandbox (assignment requirement) — currently Stripe Checkout test mode is implemented instead |
| **Order management** | Buyer orders, operator batch orders, admin all transactions |
| **Batch status lifecycle** | Open → Dispatched → Delivered; Open → Cancelled (refund pending) |
| **Stock protection** | Atomic conditional stock update prevents overselling |
| **AI assistant** | Gemini-powered chatbot grounded in verified batch/crop data |
| **Analytics** | MongoDB aggregation dashboards for operator and admin |
| **Profile** | Update name, photo, phone, district, address (farm name for operators) |
| **Forgot password** | Reset link via email/dev inbox, token-based password change |
| **Responsive UI** | Mobile, tablet, desktop support; sticky navbar; dashboard sidebar |

---

## User Roles & Access

| Role | Can |
|------|-----|
| **Buyer (User)** | Browse batches, pre-order, view own orders & payments, use AI, update profile |
| **Operator** | Create/manage own batches after admin verification, view orders for own batches, update batch status |
| **Admin** | Manage crops (CRUD), verify/unverify operators, manage users, view all batches & transactions, view analytics |

---

## Technology Stack

### Frontend (`client/`)
| Package | Purpose |
|---------|---------|
| `next` 16.5.3 | App Router framework |
| `react` 19.3.1 | UI library |
| `typescript` | Type safety |
| `tailwindcss` 4 | Styling |
| `better-auth` client | Authentication client |
| `framer-motion` | Animations (banner, batch cards) |
| `sonner` / `react-hot-toast` | Toast notifications |
| `recharts` | Charts (admin analytics) |

### Backend (`server/`)
| Package | Purpose |
|---------|---------|
| `node` / `express` 5 | Runtime & web framework |
| `typescript` | Type safety |
| `mongodb` / `mongoose` 9 | Database & ODM |
| `better-auth` | Authentication (MongoDB adapter) |
| `stripe` | Checkout + Webhooks (current payment gateway) |
| `google-generative-ai` | Gemini AI |
| `tsx` | Test runner |

---

## Architecture

- Separate `client/` and `server/` root folders
- **5 application MongoDB collections:** `users`, `crops`, `batches`, `orders`, `payments`
- BetterAuth stores users in its own `users` collection (shared) plus auto-created `session`, `account`, `verification` collections (not counted in the 5)
- Modular Express pattern: `modules/crop`, `modules/batch`, `modules/order`, `modules/payment`, `modules/ai`, `modules/dashboards`, `modules/users`, `modules/uploads`
- Role middleware: `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin`

---

## Installation & Run

### Prerequisites
- Node.js 18+
- MongoDB (Atlas or local)

### Client
```bash
cd client
npm install
cp .env.example .env.local   # edit with your values
npm run dev                  # starts on http://localhost:3000
npm run typecheck            # TypeScript typecheck
npm run lint                 # ESLint
npm test                     # unit tests
npm run build                # production build
```

### Server
```bash
cd server
npm install
cp .env.example .env         # edit with your values
npm run dev                  # starts on http://localhost:5000
npm run typecheck            # TypeScript typecheck
npm run lint                 # ESLint
npm test                     # unit tests (no DB required)
npm run test:db              # integration tests (requires MONGODB_TEST_URI)
npm run build                # production build
npm run db:indexes           # create indexes explicitly
```

---

## Environment Variables

### Server (`.env`) — never commit

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | Server port | `5000` |
| `NODE_ENV` | Environment | `development` |
| `CLIENT_URL` | Frontend origin for CORS | `http://localhost:3000` |
| `MONGODB_URI` | Server-side MongoDB connection string with database name in its path | `mongodb://<user>:<password>@<host>:27017/krishihat_dev` |
| `BETTER_AUTH_SECRET` | BetterAuth signing secret | 32+ random chars |
| `JWT_SECRET` | JWT signing/verification secret | 64+ hex chars |
| `GEMINI_API_KEY` | Google Gemini API key (server-side only) | `...` |
| `BETTER_AUTH_URL` | BetterAuth base URL | `http://localhost:3000` |
| `BETTER_AUTH_JWKS_URL` | BetterAuth JWKS endpoint | `http://localhost:3000/api/auth/jwks` |
| `BETTER_AUTH_ISSUER` | BetterAuth issuer | `http://localhost:3000` |
| `BETTER_AUTH_AUDIENCE` | BetterAuth audience | `http://localhost:3000` |

### Client (`.env.local`) — public config and server-only auth settings

| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API base URL | `http://localhost:5000/api` |
| `BETTER_AUTH_URL` | BetterAuth base URL | `http://localhost:3000` |
| `MONGODB_URI` | Server-only BetterAuth MongoDB connection; database name belongs in its URI path | `mongodb://<user>:<password>@<host>:27017/krishihat_dev` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | (optional) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | (optional) |

> **Never commit `.env` or `.env.local`.** Both are in `.gitignore`.

---

## API Routes

### Public
- `GET /api/batches` — list open batches (search, filter, sort, pagination)
- `GET /api/batches/:id` — batch details
- `GET /api/crops` — list active crops

### Authentication (BetterAuth, `/api/auth/*`)
- `POST /api/auth/email/sign-up` — register
- `POST /api/auth/email/sign-in` — login
- `POST /api/auth/request-password-reset` — forgot password
- `POST /api/auth/reset-password` — reset password
- `GET /api/auth/jwks` — JWKS endpoint

### Buyer (verifyToken + verifyUser)
- `POST /api/orders` — create order
- `GET /api/orders/my` — my orders
- `GET /api/payments/my` — my payments
- `POST /api/ai/chat` — AI assistant

### Operator (verifyToken + verifyOperator)
- `POST /api/batches` — create batch
- `PATCH /api/batches/:id` — update batch
- `DELETE /api/batches/:id` — delete batch
- `PATCH /api/batches/:id/status` — change status
- `GET /api/batches/:id/orders` — batch orders
- `GET /api/operator/stats` — operator dashboard stats

### Admin (verifyToken + verifyAdmin)
- `POST/PATCH/DELETE /api/crops` — crop CRUD
- `GET /api/admin/users` — manage users
- `PATCH /api/admin/users/:id/verify` — verify/unverify operator
- `GET /api/admin/batches` — all batches
- `GET /api/admin/payments` — all transactions
- `GET /api/admin/stats` — admin analytics

---

## Database Collections

| Collection | Purpose | Managed By |
|------------|---------|------------|
| `users` | Accounts, roles, profiles | BetterAuth + profile updates |
| `crops` | Crop master data | Admin CRUD |
| `batches` | Harvest batches | Verified operators |
| `orders` | Buyer pre-orders | Buyers |
| `payments` | Payment transactions | SSLCommerz / Stripe webhook |

---

## Assignment Compliance Status

| Requirement | Status |
|-------------|--------|
| README with project name, purpose, live URL, admin credentials, key features, npm packages | ✅ This file |
| Secure env vars (`.env`, `.env.local`) | ✅ Implemented |
| Modular pattern (route/controller/service/model per module) | ✅ Implemented |
| 5 MongoDB collections | ✅ `users`, `crops`, `batches`, `orders`, `payments` |
| Role-based middlewares | ✅ `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` |
|  Stripe Checkout used instead 
| Server-side search/filter/sort | ✅ Implemented |
| Server-side pagination | ✅ Implemented |
| No overselling (atomic stock update) | ✅ Implemented |
| AI assistant (Gemini, server-side key) | ✅ Implemented |
| Typecheck + Lint + Tests passing | ✅ Server 204/204, Client 100/100 |

---

## Known Deviations

1. **Payment gateway:** Assignment requires SSLCommerz sandbox; this project uses Stripe Checkout test mode. Instructor approval may be needed for payment grading.
2. **No live deployment:** Frontend and backend are not yet deployed to production URLs.
3. **No git commit history:** Assignment requires 20+ client and 12+ server meaningful commits.
4. **No seeded passwords:** Seeded admin/operator accounts have no passwords; set them via `/register` or `/forgot-password`.

---

## License

Internal assignment project — KrishiHaat Assignment 10 (Category 0008).