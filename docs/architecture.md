# KrishiHaat — Architecture and Decisions

This document records the architecture decisions for **KrishiHaat — Farm-to-Home Harvest Pre-Order Platform**. The canonical specification is [`docs/assignment-requirements.md`](assignment-requirements.md) (the supplied Stripe edition of the architecture and A-to-Z plan). If anything here conflicts with that document, the specification takes precedence.

> **Implementation status:** This document describes what is implemented in the Prompt 01 foundation and Prompt 02 database foundation, plus the planned architecture for later phases. Only the items listed in [Section 8](#8-implementation-status-prompts-01-and-02) are implemented today; everything marked as planned belongs to later prompts. Database specifics are in [`docs/database-design.md`](database-design.md).

## 1. Repository and Application Boundaries

```text
KrishiHaat/
├── client/                 # Next.js App Router frontend ONLY
├── server/                 # Express backend ONLY
├── docs/
│   ├── assignment-requirements.md
│   └── architecture.md
├── README.md
└── .gitignore
```

| Concern | Owner | Notes |
|---|---|---|
| Public pages, authentication screens, dashboards, payment result pages | `client/` | Next.js App Router pages, layouts and React components |
| Frontend API client, hooks, UI state | `client/` | Calls the Express API over HTTP; attaches `Authorization: Bearer <token>` to protected requests |
| BetterAuth Next.js integration (route handler and auth configuration) | `client/` | Uses the MongoDB adapter; runs server-side inside the Next.js application, not in the browser |
| Express app, REST API, middlewares | `server/` | Routes, controllers, services and request handling |
| Mongoose models and MongoDB access | `server/` | The five application collections only |
| JWT verification and role/verification middleware | `server/` | `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` |
| Stripe Checkout Session creation, webhook verification, payment state, refund reconciliation | `server/` | Secret and webhook keys never leave the server |
| Google Gemini integration | `server/` | Private API key stays server-side |
| Main README and project documentation | repository root / `docs/` | Setup, architecture and requirements |

**Separation rules:**

1. `client/` and `server/` are physically separate, each with its own `package.json`, `package-lock.json`, TypeScript configuration, ESLint configuration and `node_modules/`. There is **no root `package.json`**.
2. The Client never imports Server source files, Mongoose models or Server configuration. All communication is through HTTP.
3. Only browser-safe `NEXT_PUBLIC_*` values exist in `client/.env.local`. All secrets live in `server/.env` (or the deployment platform's server-side environment settings).
4. Dependency installation, build and startup commands are run independently inside each application.
5. A single Git repository may exist at the `KrishiHaat/` root; client and server work is tracked separately for the assignment's separate commit minimums.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js App Router + TypeScript |
| Backend | Node.js + Express + TypeScript |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | BetterAuth |
| Authorization | JWT Bearer Token |
| Payment | Stripe Checkout + Webhooks |
| AI | Google Gemini |
| Charts | Recharts |
| UI | Tailwind CSS + shadcn/ui |
| Animation | Motion / Framer Motion |
| Notifications | Sonner |

**Decision — TypeScript everywhere:** both applications use TypeScript with `strict: true`. The Client follows Next.js defaults plus React strict typing; the Server enables `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch` and unused-symbol checks.

**Decision — version pinning:** TypeScript `latest` (7.x) is outside the supported peer range (`<6.1.0`) of both `@next/eslint-plugin-next`/`eslint-config-next` 16.5.3 and `typescript-eslint` 8.76.0. The Server therefore pins TypeScript `~6.0.3`, while the Client uses the version installed by `create-next-app` (5.9.3). Both satisfy the declared peer ranges.

**Dependency timing:** Database drivers, ODM, authentication, Stripe SDK, Gemini SDK, charting, component, animation and notification packages are installed in the phase that implements them, not in the foundation. See Section 8 for the exact foundation dependency set.

## 3. Database Constraints

KrishiHaat uses **exactly five application collections**:

| # | Collection | Created / updated by | Purpose |
|---:|---|---|---|
| 1 | `users` | BetterAuth registration, profile update, Admin | Account, role, profile; operator farm details and verification flag |
| 2 | `crops` | Admin | Master crop data used to create batches |
| 3 | `batches` | Verified Operator | One upcoming harvest for one crop, with BDT price and kg capacity |
| 4 | `orders` | User (Buyer) | A buyer's pre-order quantity from one batch |
| 5 | `payments` | Stripe Checkout / Webhook flow | Every payment attempt: pending, succeeded, failed, cancelled, refund pending, refunded |

Constraints that must be preserved by every later phase:

- **No sixth application collection.** BetterAuth's supporting collections (such as session, account and verification collections auto-created by its MongoDB adapter) are explicitly excluded from the five-collection limit. They are not application collections and must not be used to store business data.
- **No duplicate users collection.** BetterAuth's MongoDB user collection is the application's single `users` collection. Application fields (`role`, `phone`, `district`, `address`, `farmName`, `isVerified`) are added to it through BetterAuth `additionalFields`; a separate application `users` model/collection must never be created.
- **Payment attempts and webhook idempotency stay inside `payments`.** Pending attempts, Stripe identifiers and processed webhook event IDs (`processedStripeEventIds`) are stored on the existing payment documents. Do not create a `stripe_events` or other sixth collection.
- **The AI module stores no new collection.** Gemini calls are made from the Server; no conversation persistence collection is added.
- **Field-level schema** (names, types, copied snapshot fields, indexes) is defined in Sections 6–7 of [`docs/assignment-requirements.md`](assignment-requirements.md) and is not duplicated or altered here. Models and their indexes are implemented in Prompt 02; field-level rules, index definitions and compatibility notes are recorded in [`docs/database-design.md`](database-design.md).

## 4. Authentication Boundary

- **BetterAuth integration belongs to the Client application's Next.js integration.** Its route handler, auth configuration and MongoDB adapter configuration live under `client/`. The handler runs on the Next.js server, not in the browser bundle.
- **Express protected APIs enforce JWT verification and role-based authorization.** The `server/` middlewares (`verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` — planned for a later phase) verify the `Authorization: Bearer <token>` header themselves. Protected Express routes must not rely on a browser session cookie being present.
- **Both applications use the same intended MongoDB user identity and data.** The token/JWT mechanism must be configured deliberately so a token issued by the authentication setup is verifiable by the Express middleware. Both sides resolve to the single `users` collection described in Section 3.
- **Public registration supports only `User` and `Operator`.** `admin` is never selectable through public registration. The server must reject or safely coerce any other submitted role to `user`, and new operators start with `isVerified: false`.
- **Admin is provisioned securely.** Admin accounts are created through a controlled provisioning/seed process, never through public registration; seeded Admin credentials are not real secrets and are never committed as real credentials.
- **Server-side authorization is authoritative.** Hiding a button or route in the frontend is not security. Buyers can access only their own orders and payments; operators can access only their own batches and the orders belonging to those batches; operator batch creation/changes require `isVerified: true`; admin routes and APIs require the Admin role. A logged-out visitor is redirected to `/login`; a wrong-role visitor is redirected to their own dashboard or shown a Forbidden page.
- **Secret boundary:** BetterAuth secrets, JWT signing secrets and MongoDB credentials exist only in `server/.env` and server-side deployment settings. The Client holds only `NEXT_PUBLIC_*` values and never receives server secrets.

## 5. Stripe Architecture (Planned)

> **Status:** Planned for a later phase. Prompt 01 installs no Stripe SDK and implements no Checkout, webhook or payment code. The Server's `.env.example` and environment validator reserve `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_CURRENCY` in `server/.env`.

### 5.1 Checkout and fulfilment flow

1. The buyer submits the pre-order form; the Client calls a protected Express API (for example `POST /api/orders`) with the Bearer token. The browser never chooses the amount or currency.
2. The Server authenticates the buyer, validates the batch (status `open`, harvest date not passed), whole-number quantity, minimum order and available stock.
3. The Server calculates the authoritative total from trusted database values: `totalAmount = quantityKg × pricePerKg + deliveryCharge` (BDT).
4. The Server saves the order as `pending` / `unpaid` and creates a `pending` payment-attempt document in the existing `payments` collection linked to the order and batch — never a sixth collection.
5. The Server creates a **Stripe Checkout Session in one-time payment mode** (`mode: 'payment'`) with a trusted line-item amount, the configured lowercase currency, buyer email and opaque internal `orderId` / `paymentId` metadata (no secrets or sensitive personal data in metadata). A deterministic idempotency key derived from the payment-attempt ID prevents duplicate Checkout Sessions on API retries.
6. The Server stores the returned Stripe Checkout Session ID on the payment attempt and returns the **Stripe-hosted Checkout page** URL. The Client redirects the buyer to that URL.
7. **Browser redirects never confirm payment.** Stripe redirects the browser to the configured `success_url` or `cancel_url` result pages, but these are display-only. The result page fetches the authoritative order/payment status from the Express API and must support a temporary "Payment processing" state when the browser returns before the webhook is processed.
8. Stripe delivers signed webhook events to the Express endpoint (for example `POST /api/payments/stripe/webhook`).
9. Express verifies the `Stripe-Signature` header against the **exact raw request body** using the webhook signing secret. The webhook route must be mounted before the global `express.json()` parser (or use a route-specific raw-body parser). Invalid signatures are rejected.
10. Express matches each event to the stored payment attempt through the Checkout Session ID and trusted metadata, and checks order ID, payment ID, amount, currency and expected state against the database before changing anything.
11. Each Stripe event is processed **idempotently**. Processed event IDs are recorded on the related payment document (`processedStripeEventIds`); Stripe retries must never confirm an order or deduct stock twice. Duplicate and out-of-order deliveries are handled safely, and no `stripe_events` collection is created.
12. **Atomic stock deduction after verified payment.** Only after the signature-verified event reports a successful payment does the Server perform a single atomic conditional update that decrements `batches.availableKg` by `quantityKg` while ensuring stock remains non-negative. Where supported (MongoDB replica set / Atlas), the payment, order and batch updates are wrapped consistently in a MongoDB transaction; the stock deduction itself remains an atomic conditional `$inc` so concurrent buyers cannot oversell the batch.
13. When the stock update succeeds: order → `confirmed` / `paid`; payment → `succeeded`; Stripe Checkout Session ID and PaymentIntent ID are stored when present; `availableKg` decreases by `quantityKg` exactly once.
14. If Stripe confirms payment but the atomic stock update fails (the last stock is already committed): the order is **not** confirmed. The order is marked `cancelled` with `paymentStatus: 'refund_pending'`, the succeeded Stripe payment record and identifiers are preserved, and refund reconciliation begins. The UI shows "Sold out, refund pending".
15. Failed, expired or cancelled Checkout attempts update the payment attempt and order (`failed` / `cancelled`, `unpaid` as appropriate) without changing stock.

### 5.2 Webhook events

Only event types required by the payment methods actually enabled in Stripe Checkout are subscribed. The planned handling from Section 13.2 of the specification:

| Stripe event | Handling |
|---|---|
| `checkout.session.completed` | Fulfil only when the matched Session reports `payment_status === 'paid'`. |
| `checkout.session.async_payment_succeeded` | Fulfil a delayed payment after Stripe reports success, with the same idempotency and stock checks. |
| `checkout.session.async_payment_failed` | Mark the attempt/order failed when still eligible for that transition. |
| `checkout.session.expired` | Mark the unpaid attempt expired/cancelled; never change stock. |
| `payment_intent.payment_failed` | Record failure for reconciliation; never override an already succeeded/paid order. |

### 5.3 Payments data and refunds

- Payment attempts are stored in the existing **`payments`** collection with its specified fields: `orderId`, `batchId`, `stripeCheckoutSessionId`, `stripePaymentIntentId`, `stripeCustomerId`, `orderAmountBdt`, `amount` (Stripe integer minor units), `currency`, `status`, `stripePaymentStatus`, `paymentMethodType`, `processedStripeEventIds`, `stripeRefundId`, `buyerEmail`, `operatorEmail`, `cropName`, `createdAt`.
- `stripeCheckoutSessionId` and `stripePaymentIntentId` are unique when present, using sparse/partial unique indexes so multiple pending attempts without a Stripe ID do not conflict.
- **Refund reconciliation happens through Stripe.** A refund is never represented as completed unless an actual Stripe Refund has been created and its success confirmed by Stripe; `stripeRefundId` is stored only when a refund is actually created. The `refund_pending` state may remain pending for manual reconciliation in the core implementation and must not be silently marked `refunded`.
- Neither the browser redirect nor client-supplied values (amount, currency, order owner, quantity, payment status) are ever treated as proof of payment.

### 5.4 Currency and amounts

- **Business prices, delivery charges, order totals and order reporting remain in BDT.** The original order amount is stored as `orderAmountBdt` on the payment attempt.
- Stripe API amounts are integer values in the smallest unit (minor units) of the configured presentment currency; the exponent of the selected currency is used (not every currency has two decimal places).
- If charging in a currency other than BDT is ever required, a documented, approved server-side conversion policy with an explicit rate source and timestamp is required; the rate used for an attempt is persisted, and the BDT order snapshot and converted Stripe amount/currency are stored and displayed separately. The currency is never silently switched and no exchange rate is hardcoded or recomputed during webhook processing.

### 5.5 Merchant eligibility, currency and settlement gate

Before live payments are enabled, the project owner must verify and record:

1. **Stripe merchant-country eligibility** — Stripe does not currently list Bangladesh as a supported standard merchant country. A Bangladesh-based business must not be assumed to be able to open a Stripe merchant account directly; an account in another country requires a genuinely eligible legal entity and that country's tax, physical address, phone, identity, website and physical bank-account requirements. False addresses, borrowed identities or fabricated business details must never be used.
2. **Account capabilities and verification status** of the actual Stripe account.
3. **Presentment currency availability** for that account country and the enabled payment methods (including whether BDT can be presented).
4. **Settlement currency and bank-account eligibility.**
5. **Approved FX policy** if conversion is needed (source, rate, timestamp, rounding), since BDT business prices remain the reporting source of truth.
6. **Configured live webhook endpoint and signing secret** on the deployed Express server (never localhost in production).

Until this gate is satisfied, development uses Stripe **test mode** only (test keys, Stripe CLI or Dashboard test webhooks, test cards). The assignment's original gateway was SSLCommerz; the Stripe substitution is a deliberate deviation recorded in Section 28.2 of the specification and may require written instructor approval.

### 5.6 Stripe secret boundary

| Variable | Location | Notes |
|---|---|---|
| `STRIPE_SECRET_KEY` | `server/.env` / server deployment secrets | Server-only; `sk_test_*` / `rk_test_*` in development. Never exposed to the Client. |
| `STRIPE_WEBHOOK_SECRET` | `server/.env` / server deployment secrets | Server-only; `whsec_*`. Never exposed to the Client. |
| `STRIPE_CURRENCY` | `server/.env` | Lowercase 3-letter presentment currency, validated at startup and explicitly configured before payment implementation. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `client/.env.local` | The only Stripe value permitted in the Client, and only for future client-side Stripe use. |

## 6. Environment and Security Foundation

- **Client template** (`client/.env.example`): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. `client/src/lib/env.ts` exposes only these browser-safe values.
- **Server template** (`server/.env.example`): `PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGODB_URI`, `BETTER_AUTH_SECRET`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY`, `GEMINI_API_KEY` — placeholders only, no real credentials. The MongoDB database name is included in the URI path.
- **Startup validation** (`server/src/config/env.ts`): `dotenv` loads `server/.env` relative to the server folder (an existing process environment variable takes precedence). Validation collects every problem and throws one clear error before the HTTP listener starts:
  - `PORT` defaults to `5000`, must be an integer 1–65535.
  - `NODE_ENV` defaults to `development`, must be `development`, `production` or `test`.
  - `CLIENT_URL` defaults to `http://localhost:3000`, must be an `http(s)` URL and is used as the single allowed CORS origin.
  - `MONGODB_URI`, when set, must include a valid database name in its URI path. The driver uses that path for the selected database.
  - `BETTER_AUTH_SECRET`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY`, and `GEMINI_API_KEY` are optional until their features arrive. When provided they are format-checked (secrets ≥ 32 characters; Stripe secret/restricted key prefixes; `whsec_` webhook secret prefix; lowercase 3-letter currency code; Gemini key without whitespace). Values are normalized (trimmed; currency lowercased) and never logged.
- **CORS:** Express allows only `env.CLIENT_URL`. In production, the deployed Client origin must be set in `CLIENT_URL`; the deployed Client domain must also be added to BetterAuth trusted origins in a later phase.
- **Repository hygiene:** the root `.gitignore` ignores `node_modules/`, `.next/`, `out/`, `dist/`, `build/`, `coverage/`, `*.tsbuildinfo`, logs, caches and all `.env` files while explicitly un-ignoring `.env.example`. `client/.gitignore` follows the same rule. Real secrets belong in `server/.env` / `client/.env.local` locally and in the hosting platform's environment settings in production; they are never committed.

## 7. Application Structure (Implemented Foundation)

### 7.1 Client — `client/`

```text
client/
├── public/                     # Static assets (.gitkeep placeholder)
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout + metadata; imports src/styles/globals.css
│   │   ├── page.tsx            # Minimal foundation homepage
│   │   └── favicon.ico
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives (later phase)
│   │   ├── layout/             # Navbar, footer, shells (later phase)
│   │   └── shared/             # Reusable cross-feature components (later phase)
│   ├── features/
│   │   ├── auth/               # BetterAuth client + auth UI (later phase)
│   │   ├── crops/              # Crop management UI (later phase)
│   │   ├── batches/            # Harvest batch UI (later phase)
│   │   ├── orders/             # Pre-order UI (later phase)
│   │   ├── payments/           # Checkout + payment result UI (later phase)
│   │   ├── dashboards/         # User, Operator, Admin dashboards (later phase)
│   │   └── ai/                 # Gemini feature UI (later phase)
│   ├── hooks/                  # Shared React hooks (later phase)
│   ├── lib/
│   │   └── env.ts              # Typed browser-safe environment access
│   ├── providers/              # App-wide providers (later phase)
│   ├── styles/
│   │   └── globals.css         # Tailwind CSS entry + base tokens
│   └── types/                  # Shared client types (later phase)
├── .env.example
├── .gitignore
├── eslint.config.mjs           # ESLint flat config (eslint-config-next core-web-vitals + TypeScript)
├── next.config.ts
├── package.json
├── package-lock.json
├── tsconfig.json               # strict: true, "@/*" -> "./src/*"
└── README.md
```

- Next.js **App Router** with the `src/` layout, `@/*` path alias, Tailwind CSS 4 (via the `@tailwindcss/turbopack` loader configured in `next.config.ts`) and the Next.js defaults generated by `create-next-app` (including `cacheComponents` and `partialPrefetching`).
- The homepage is a static Server Component: header, hero, three foundation cards and a footer. It does not call the API, render real harvest data or implement any final UI.
- `src/lib/env.ts` is the single place browser-safe environment values are read. Future API-client code in `src/lib/` will use `NEXT_PUBLIC_API_URL` and attach the Bearer token for protected Server requests.
- ESLint config ignores `.next/**`, `out/**`, `build/**` and `next-env.d.ts`.

### 7.2 Server — `server/`

```text
server/
├── src/
│   ├── config/
│   │   ├── env.ts              # dotenv loading + validated, frozen env object
│   │   └── database.ts         # Mongoose connect/disconnect + safe state accessors
│   ├── middlewares/
│   │   ├── notFound.ts         # 404 -> AppError(404)
│   │   └── errorHandler.ts     # Central JSON error handler
│   ├── modules/                # Five application models; other files arrive in later prompts
│   │   ├── users/
│   │   │   └── user.model.ts   # `users` collection (shared with future BetterAuth)
│   │   ├── crops/
│   │   │   └── crop.model.ts   # `crops` collection
│   │   ├── batches/
│   │   │   └── batch.model.ts  # `batches` collection
│   │   ├── orders/
│   │   │   └── order.model.ts  # `orders` collection
│   │   ├── payments/
│   │   │   └── payment.model.ts # `payments` collection
│   │   └── ai/                 # Empty placeholder (.gitkeep); no collection
│   ├── scripts/
│   │   └── initIndexes.ts      # Explicit non-destructive index creation
│   ├── utils/
│   │   ├── AppError.ts         # Operational HTTP error class
│   │   └── validation.ts       # Shared schema validation helpers
│   ├── types/
│   │   ├── database.ts         # Model/collection name constants
│   │   └── enums.ts            # Shared allowed values
│   ├── app.ts                  # createApp(): Express app assembly
│   └── server.ts               # HTTP listener, DB startup, graceful shutdown
├── tests/
│   ├── unit/                   # Model validation, mappings, indexes, health tests
│   ├── integration/            # Optional real-MongoDB test (gated by MONGODB_TEST_URI)
│   └── helpers/
├── .env.example
├── eslint.config.mjs           # ESLint flat config (js + typescript-eslint)
├── package.json
├── package-lock.json
├── tsconfig.json               # strict, NodeNext, src -> dist
├── tsconfig.test.json          # typecheck for src + tests (no emit)
└── dist/                       # Build output (git-ignored)
```

**Request pipeline** (`src/app.ts`):

1. `x-powered-by` disabled.
2. `cors({ origin: env.CLIENT_URL })`.
3. `express.json({ limit: "1mb" })` (the future raw-body Stripe webhook route must be mounted before this parser).
4. `GET /health` → `200` with `{ status: "ok", service, environment, uptimeSeconds, timestamp }` (liveness; independent of the database).
5. `GET /health/ready` → `200` with `{ status: "ready", service, database: "connected", timestamp }` only while MongoDB is connected; otherwise `503` with `{ status: "not_ready", ..., database: "disconnected" | "connecting" | "disconnecting" }`. Never exposes URIs, credentials or driver errors.
6. Future feature routers under `/api` (not implemented yet).
7. `notFound` → forwards `AppError(404, "Route not found: <METHOD> <url>")`.
8. `errorHandler` → consistent `{ success: false, message }` JSON. Known `AppError`s and exposed 4xx parser errors keep their status and message; malformed JSON becomes `400`; unexpected errors are logged server-side and return a generic `500` (stack only in development). If headers are already sent, the error is delegated to Express's default handler.

**Server entry** (`src/server.ts`): creates the app, listens on `env.PORT`, then starts the MongoDB connection without blocking HTTP. A connection failure is logged with a sanitized label only; the process stays up and `/health/ready` reports `503`. On `SIGINT`/`SIGTERM` it closes the HTTP server, awaits the database disconnect, and exits (10-second force-exit guard).

**Database layer** (`src/config/database.ts`, models): Mongoose 9 uses the database named in `MONGODB_URI`, finite timeouts, a bounded pool, `autoIndex`/`autoCreate` disabled and `bufferCommands: false`; repeated `connectDatabase()` calls share one attempt. Each of the five models explicitly maps to its collection and declares its indexes; `npm run db:indexes` builds them with `createIndexes()` only (never drops or resets). Details are in [`docs/database-design.md`](database-design.md).

**Module responsibility rule for every future backend feature:** each module keeps separate route, controller, service and model responsibilities (for example `crop.route.ts`, `crop.controller.ts`, `crop.service.ts`, `crop.model.ts`). Mongoose models exist only for the five application collections; the `ai` module calls Gemini from a service and has no collection of its own. Business rules and authorization are enforced in services/middlewares, never only in the Client.

## 8. Implementation Status (Prompts 01 and 02)

### Prompt 01 — Foundation (implemented)

- Root layout, `.gitignore`, `README.md`, `docs/assignment-requirements.md` (verbatim copy; SHA-256 matches the supplied file), and this document.
- Client: Next.js App Router + React + strict TypeScript + Tailwind CSS + ESLint; `src/` folder architecture; typed browser-safe env helper; minimal homepage; `.env.example`; independent lockfile and scripts (`dev`, `build`, `start`, `lint`, `typecheck`).
- Server: Express + strict TypeScript + ESLint; env loading/validation; CORS, JSON parsing, `/health`, 404 handler, central error handler, `AppError`, graceful shutdown; `.env.example`; independent lockfile and scripts (`dev`, `build`, `start`, `lint`, `lint:fix`, `typecheck`, `clean`).
- Installed foundation dependencies — Client: `next`, `react`, `react-dom`; dev: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/turbopack`, `eslint`, `eslint-config-next`. Server: `express`, `cors`, `dotenv`; dev: `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors`, `eslint`, `@eslint/js`, `typescript-eslint`, `globals`.

### Prompt 02 — Database Foundation (implemented)

- MongoDB database selection is embedded and validated in `MONGODB_URI`.
- `server/src/config/database.ts`: reusable, idempotent `connectDatabase()` / `disconnectDatabase()`, safe state accessors, sanitized errors, bounded pool/timeouts, no URI logging, graceful shutdown integration.
- `GET /health/ready` readiness endpoint (`200` connected, `503` otherwise) alongside the unchanged liveness `/health`.
- Exactly five Mongoose models with explicit collections and validators: `User` → `users`, `Crop` → `crops`, `Batch` → `batches`, `Order` → `orders`, `Payment` → `payments`; shared enums/constants/validation helpers.
- Declared indexes on all five schemas, including partial unique indexes for Stripe Checkout Session and PaymentIntent IDs, and a multikey index for `processedStripeEventIds`.
- Explicit non-destructive `initIndexes.ts` script (`npm run db:indexes`, `npm run db:indexes:prod`); `autoIndex`/`autoCreate` disabled at runtime.
- `docs/database-design.md`, unit tests (models, mappings, indexes, health/readiness) and an optional real-MongoDB integration test gated by `MONGODB_TEST_URI`.
- Installed dependency — Server: `mongoose` 9.13.6. Server scripts added: `db:indexes`, `db:indexes:prod`, `test`, `test:db`; `typecheck` now also checks tests via `tsconfig.test.json`.

**Not implemented yet (later prompts/phases)**

- Seed data (Admin/Operator/Crop/Batch seed scripts).
- BetterAuth configuration, registration/login, Google authentication.
- JWT verification/role middleware implementation.
- Crop, batch, order, payment, dashboard and AI APIs or UI; any feature routers.
- Stripe Checkout Session creation, webhook route, payment state updates and refunds.
- Gemini API integration.
- Final application UI, charts, animations and toasts.
