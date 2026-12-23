# KrishiHaat — Database Design (Prompt 02)

This document records the MongoDB/Mongoose foundation implemented in **Prompt 02**. It complements [`docs/architecture.md`](architecture.md) and §6–§7 of [`docs/assignment-requirements.md`](assignment-requirements.md), which remain the canonical specification. Authentication, business APIs, Stripe and Gemini are **not** implemented in this phase.

## 1. Overview and Invariants

- **Database:** MongoDB, accessed only by the Express Server (`server/`) through Mongoose 9.
- **Database name:** embedded in the `MONGODB_URI` path and used directly by the MongoDB driver. Keep the environment variable and URI as the single source of connection configuration.
- **Exactly five application collections:** `users`, `crops`, `batches`, `orders`, `payments`. Each Mongoose model declares its collection explicitly, and model names are `User`, `Crop`, `Batch`, `Order`, `Payment`.
- **No sixth application collection:** no `stripe_events`, AI conversation, or other business collection. BetterAuth's future session/account/verification collections are authentication-support collections and are not counted — they must never store KrishiHaat business data.
- **No duplicate users collection:** BetterAuth must use this same `users` collection (Section 7).
- **No seed data, seed script, or destructive operation** is part of this phase. No collections are dropped and no existing records are deleted or reset.

## 2. MongoDB Connection (`server/src/config/database.ts`)

### 2.1 Environment

| Variable | Required | Rule |
|---|---|---|
| `MONGODB_URI` | For a live connection | Must use `mongodb://` or `mongodb+srv://` and include a valid database name in its path (for example `/krishihat_dev`). Optional at process start so the API can boot and report readiness `503` while the database is unavailable. Never printed or logged. |

`server/src/config/env.ts` loads `server/.env` relative to the server folder. Existing process environment variables take precedence (useful for deployment secrets and isolated integration tests).

### 2.2 Connection settings

`DATABASE_CONNECTION_OPTIONS` (frozen; contains no URI or credentials):

| Option | Value | Reason |
|---|---|---|
| `dbName` | Omitted | The MongoDB driver selects the database from the URI path. |
| `appName` | `krishihaat-server` | Identifies the application in MongoDB server logs/Atlas. |
| `serverSelectionTimeoutMS` | `5000` | Fail fast when MongoDB is unreachable so readiness reflects reality quickly. |
| `connectTimeoutMS` | `10000` | Bounded initial connection attempt. |
| `socketTimeoutMS` | `45000` | Detects dead sockets. |
| `maxPoolSize` / `minPoolSize` | `10` / `0` | Bounded pool that scales down to zero when idle. |
| `maxIdleTimeMS` | `60000` | Closes idle pooled connections. |
| `retryWrites` / `retryReads` | `true` / `true` | Standard MongoDB driver retryable operations for replica sets such as Atlas. |
| `autoIndex` / `autoCreate` | `false` / `false` | Indexes are created explicitly by `npm run db:indexes`; importing a model never builds indexes or creates collections implicitly. |
| `bufferCommands` | `false` | Queries fail immediately while disconnected instead of silently queueing. |

### 2.3 Reusable functions and behavior

- `connectDatabase()`:
  - Returns immediately when already connected (`readyState === 1`).
  - Shares one in-flight promise across concurrent calls, so hot reloads, overlapping script paths or double calls never open duplicate connections.
  - Uses `MONGODB_URI` and `DATABASE_CONNECTION_OPTIONS` only. It never accepts a URI argument, so request or user input can never influence the connection target.
  - On failure, throws `DatabaseConnectionError` carrying only a sanitized driver error class name (for example `MongoServerSelectionError`). The original driver error is not attached, and the URI, host list, username and password are never in the error or logs.
- `disconnectDatabase()`: awaits any in-flight attempt, closes the connection when open and is safe to call repeatedly or when already disconnected.
- `getDatabaseState()` / `isDatabaseConnected()`: expose only `disconnected | connected | connecting | disconnecting` / a boolean.
- Connection event listeners are attached once and log only coarse states or sanitized error class names. A connection `error` listener is always present so an emitted error cannot crash the process.
- `mongoose.connection` may automatically reconnect after a transient drop once an initial connection succeeded; if the initial connection fails, the API stays up and `/health/ready` reports `503` until connectivity is restored (restarting the process retries the initial connection).

### 2.4 Startup, shutdown and readiness

- **Startup** (`server/src/server.ts`): the HTTP listener starts first; the database connection is then initialized without blocking HTTP. If `MONGODB_URI` is unset or the connection fails, the failure is logged with a safe label and the process stays up.
- **Liveness — `GET /health`:** always `200` while the process is running. It reports application health only and never checks the database.
- **Readiness — `GET /health/ready`:** `200` only when the database state is `connected`; `503` for `disconnected`, `connecting` or `disconnecting`:

```json
// 200 OK
{ "status": "ready", "service": "krishihaat-server", "database": "connected", "timestamp": "..." }

// 503 Service Unavailable
{ "status": "not_ready", "service": "krishihaat-server", "database": "disconnected", "timestamp": "..." }
```

Only the coarse state is exposed — never URIs, hosts, credentials, stack traces or driver error messages.
- **Graceful shutdown:** `SIGINT`/`SIGTERM` closes the HTTP server, then awaits `disconnectDatabase()`, then exits (with a 10-second force-exit guard). Repeated signals are ignored while shutdown is in progress.

## 3. Collection Relationships

| Relationship | Field mapping | Cardinality |
|---|---|---|
| Crop → Batches | `batches.cropId` → `crops._id` | One crop has many batches |
| Operator (User) → Batches | `batches.operatorEmail` → `users.email` (snapshot) | One operator has many batches |
| Batch → Orders | `orders.batchId` → `batches._id` | One batch has many orders |
| Buyer (User) → Orders | `orders.buyerEmail` → `users.email` (snapshot) | One buyer has many orders |
| Order → Payments | `payments.orderId` → `orders._id` | One order has one or more payment attempts |
| Batch → Payments | `payments.batchId` → `batches._id` | One batch has many payment attempts |

Orders and payments keep copied snapshot fields (titles, crop, image, harvest date, operator/farm, prices, delivery charge, emails, crop name) so later edits to a crop, batch or user profile never rewrite historical records. `ref` values on `ObjectId` fields are for future `populate()`/application logic; MongoDB itself does not enforce foreign keys.

## 4. Models and Fields

All models use `timestamps: true`, which maintains `createdAt` and `updatedAt`. All timestamps are server-managed UTC dates. Common validation helpers live in `server/src/utils/validation.ts`; shared enums/constants live in `server/src/types/enums.ts` and `server/src/types/database.ts`.

### 4.1 `users` — `User` (`server/src/modules/users/user.model.ts`)

Single user collection shared with the future BetterAuth setup.

| Field | Type | Required | Default / rule |
|---|---|---|---|
| `_id` | ObjectId | auto | MongoDB identifier (BetterAuth-compatible) |
| `name` | String | Yes | Trimmed |
| `email` | String | Yes | Trimmed, lowercased, email format, unique |
| `emailVerified` | Boolean | No | Default `false`; BetterAuth base field |
| `image` | String | No | Trimmed profile image URL; BetterAuth base field |
| `role` | String enum | No | `user \| operator \| admin`, default `user` |
| `phone` | String | No | Trimmed contact number |
| `district` | String | No | Trimmed district name |
| `address` | String | No | Trimmed delivery/farm address |
| `farmName` | String | No | Trimmed operator farm/group name |
| `isVerified` | Boolean | No | Default `false`; operator verification flag |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

**Admin safety:** the schema enum permits `admin` so provisioned Admin documents are valid, but public registration must only ever assign a role from `PUBLIC_REGISTRATION_ROLES` (`user`, `operator`). Registration code in a later phase must coerce/reject any other submitted role (defaulting to `user`) and must never trust a browser-provided `role`. The future Admin seed/provisioning flow is the only path allowed to create `admin` users, and new operators start with `isVerified: false`.

### 4.2 `crops` — `Crop` (`server/src/modules/crops/crop.model.ts`)

| Field | Type | Required | Default / rule |
|---|---|---|---|
| `_id` | ObjectId | auto | MongoDB identifier |
| `name` | String | Yes | Trimmed, unique |
| `category` | String enum | Yes | `Fruit`, `Vegetable`, `Rice & Grain`, `Fish`, `Honey & Dairy`, `Spice` |
| `image` | String | Yes | Trimmed image URL |
| `season` | String | Yes | Trimmed season label |
| `description` | String | Yes | Trimmed description |
| `isActive` | Boolean | No | Default `true`; inactive crops cannot be used for new batches (enforced by future service) |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

### 4.3 `batches` — `Batch` (`server/src/modules/batches/batch.model.ts`)

| Field | Type | Required | Default / rule |
|---|---|---|---|
| `_id` | ObjectId | auto | MongoDB identifier |
| `cropId` | ObjectId → `Crop` | Yes | Reference to `crops._id` |
| `cropName` | String | Yes | Trimmed; copied from crop |
| `category` | String enum | Yes | Same six crop categories; copied from crop |
| `title` | String | Yes | Trimmed |
| `description` | String | Yes | Trimmed |
| `image` | String | Yes | Trimmed image URL |
| `district` | String | Yes | Trimmed district |
| `harvestDate` | Date | Yes | Expected harvest date |
| `totalKg` | Number | Yes | Positive safe integer |
| `availableKg` | Number | Yes (auto) | Non-negative safe integer; defaults to `totalKg` on creation; may never exceed `totalKg` |
| `pricePerKg` | Number | Yes | Positive finite BDT amount (decimals allowed) |
| `minOrderKg` | Number | Yes | Positive safe integer |
| `deliveryCharge` | Number | Yes | Non-negative finite BDT amount (`0` allowed) |
| `status` | String enum | No | `open \| dispatched \| delivered \| cancelled`, default `open` |
| `operatorName` | String | Yes | Trimmed |
| `operatorEmail` | String | Yes | Trimmed, lowercased, email format |
| `farmName` | String | Yes | Trimmed |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

**Creation invariants (pre-validate hook):**

- When a new batch omits `availableKg`, it is set to `totalKg` before validation (fractional `totalKg` still fails its own validator).
- When a new batch supplies `availableKg`, it must equal `totalKg`; any other value fails validation (`availableKg must equal totalKg when a batch is created`).
- For every document (new or existing), `availableKg` may not exceed `totalKg`.
- Existing documents (for example after confirmed sales reduced availability) can hold `0 <= availableKg <= totalKg`.

**Sold Out presentation:** `Sold Out` is **not** a stored status and is not in the enum. The schema exposes a computed virtual `isSoldOut` (`availableKg === 0`) and exports `isBatchSoldOut(batch)`. Future services may use the virtual when serializing or the helper when computing filters. A sold-out batch keeps its stored lifecycle status (typically `open` until dispatched/cancelled).

### 4.4 `orders` — `Order` (`server/src/modules/orders/order.model.ts`)

All fields are required snapshots unless noted.

| Field | Type | Default / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated |
| `batchId` | ObjectId → `Batch` | Required reference to `batches._id` |
| `batchTitle` | String | Trimmed snapshot |
| `cropName` | String | Trimmed snapshot |
| `image` | String | Trimmed snapshot |
| `harvestDate` | Date | Snapshot |
| `operatorEmail` | String | Lowercased, email format; snapshot |
| `farmName` | String | Trimmed snapshot |
| `buyerName` | String | Trimmed |
| `buyerEmail` | String | Lowercased, email format |
| `buyerPhone` | String | Trimmed |
| `deliveryAddress` | String | Trimmed |
| `deliveryDistrict` | String | Trimmed |
| `quantityKg` | Number | Positive safe integer |
| `pricePerKg` | Number | Positive finite BDT amount |
| `deliveryCharge` | Number | Non-negative finite BDT amount |
| `totalAmount` | Number | Positive finite BDT amount; **derived by the model** (see below) |
| `status` | String enum | `pending \| confirmed \| dispatched \| delivered \| failed \| cancelled`, default `pending` |
| `paymentStatus` | String enum | `unpaid \| paid \| refund_pending`, default `unpaid` |
| `createdAt` / `updatedAt` | Date | Timestamps |

**Server-side total:** a pre-validate hook always recomputes `totalAmount = quantityKg * pricePerKg + deliveryCharge` whenever those three components are valid. A caller-supplied or browser-supplied `totalAmount` is overwritten, and omitting it is allowed because it is derived. This is defence in depth; the future order service must still calculate the total from trusted batch data and ignore any client-provided amount.

**No legacy gateway fields:** the old SSLCommerz `tranId` field is not defined on any model; Stripe identifiers live only on `payments`.

### 4.5 `payments` — `Payment` (`server/src/modules/payments/payment.model.ts`)

Each B5 Payment document is the one initial attempt for an Order. A retry-after-expiry/new-attempt policy is not implemented and requires separate approval.

| Field | Type | Required | Default / rule |
|---|---|---|---|
| `_id` | ObjectId | auto | MongoDB identifier |
| `orderId` | ObjectId → `Order` | Yes | Reference to `orders._id` |
| `batchId` | ObjectId → `Batch` | Yes | Reference to `batches._id` |
| `paymentRef` | String | New B5 attempts | Immutable `KH-PAY-<year>-<random-base32>` public reference; partial unique index |
| `orderIdempotencyKeyHash` | String | New B5 attempts | SHA-256 digest copied from the owning B4 Order; never the raw header |
| `stripeCheckoutIdempotencyKey` | String | New B5 attempts | Immutable server-generated key, persisted before the Stripe API call; partial unique index |
| `checkoutCreationState` | String enum | No | `prepared \| creating \| unknown \| created \| failed \| expired`, default `prepared` |
| `checkoutCreationStartedAt` / `checkoutIdempotencyExpiresAt` | Date | No | Reconciliation timestamps; unknown results may retry the same key only inside the conservative window |
| `stripeCheckoutSessionId` | String | No | Trimmed, non-blank when present; unique when present (partial unique index) |
| `stripeCheckoutUrl` / `stripeCheckoutExpiresAt` | String / Date | No | Persisted hosted Checkout URL and Stripe expiry; returned only to the owning buyer |
| `stripePaymentIntentId` | String | No | Trimmed, non-blank when present; unique when present (partial unique index) |
| `stripeCustomerId` | String | No | Trimmed, non-blank when present; not unique (one customer may have many payments) |
| `orderAmountBdt` | Number | Yes | Positive finite BDT amount; original trusted order total |
| `amount` | Number | Yes | Positive safe **integer** in the minor units of `currency` (never a decimal major-unit amount) |
| `currency` | String | Yes | Trimmed, lowercased 3-letter ISO code (for example `bdt`); stored lowercase |
| `status` | String enum | No | `pending \| succeeded \| failed \| cancelled \| refund_pending \| refunded`, default `pending` |
| `captureDisposition` | String enum | No | `canonical \| duplicate_capture`; distinguishes the Order's one canonical capture from a later extra capture |
| `duplicateCaptureOfPaymentId` | ObjectId → `Payment` | No | Canonical Payment for a tracked duplicate capture |
| `refundReason` | String enum | No | `stock_unavailable \| order_cancelled \| duplicate_capture`; records refund reconciliation reason, not refund success |
| `stripePaymentStatus` | String | No | Non-blank when present; raw Stripe status for reconciliation (for example `paid`, `unpaid`) |
| `paymentMethodType` | String | No | Non-blank when present (for example `card`) |
| `processedStripeEventIds` | String[] | No | Default `[]` (fresh array per document); each entry trimmed, non-empty and unique within the array; indexed for lookup |
| `stripeRefundId` | String | No | Non-blank when present; set only when a Stripe Refund is actually created |
| `buyerEmail` | String | Yes | Trimmed, lowercased, email format; copied for history/analytics |
| `operatorEmail` | String | Yes | Trimmed, lowercased, email format; copied for history/analytics |
| `cropName` | String | Yes | Trimmed; copied for history/analytics |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

**Amounts and currency:**

- `orderAmountBdt` is the original trusted **BDT** order total from the `orders` snapshot. It is the business/reporting source of truth.
- `amount` is the Stripe charge amount in the **integer minor units** of `currency`. B5 is BDT-only; BDT uses two minor-unit decimal places, so `1,500.50 BDT` is `150050`. Amounts with more than two decimal places are rejected rather than rounded.
- `currency` is always lowercase `bdt` for B5. The configured Stripe test Account and its Country Spec must support BDT payment and bank-account currencies, and the Account default currency must be BDT. No FX or fallback currency is used.

## 5. Index Strategy

All indexes are declared on the schemas and created by the explicit script (Section 6). `_id` is indexed automatically by MongoDB and is not listed below. No duplicate or redundant indexes are declared.

### 5.1 `users`

| Keys | Options | Purpose |
|---|---|---|
| `{ email: 1 }` | `unique: true` | Login/identity lookup; one account per email |
| `{ role: 1, isVerified: 1 }` | — | Admin user lists and pending-operator verification queues |

### 5.2 `crops`

| Keys | Options | Purpose |
|---|---|---|
| `{ name: 1 }` | `unique: true` | Unique crop names; public listing sorted by name |
| `{ category: 1, isActive: 1 }` | — | Active crops by category |

### 5.3 `batches`

| Keys | Options | Purpose |
|---|---|---|
| `{ cropId: 1 }` | — | Batches for a crop (including preventing deletion of a crop used by a batch) |
| `{ status: 1, harvestDate: 1 }` | — | Public open-batch listings ordered by harvest date; lifecycle queries |
| `{ category: 1, district: 1 }` | — | Category and district filters |
| `{ pricePerKg: 1 }` | — | Price sorting (ascending or descending) |
| `{ operatorEmail: 1, createdAt: -1 }` | — | Operator's own batches, newest first |
| `{ availableKg: 1 }` | — | Availability filtering (including sold-out `availableKg: 0`) |

### 5.4 `orders`

| Keys | Options | Purpose |
|---|---|---|
| `{ buyerEmail: 1, createdAt: -1 }` | — | Buyer order history, newest first |
| `{ batchId: 1, status: 1 }` | — | Orders for a batch filtered by order status |
| `{ operatorEmail: 1 }` | — | Operator's incoming orders |
| `{ paymentStatus: 1 }` | — | Payment follow-up/reconciliation lists |

### 5.5 `payments`

| Keys | Options | Purpose |
|---|---|---|
| `{ orderId: 1 }` | `unique: true` | Enforce one initial Payment attempt per Order |
| `{ paymentRef: 1 }` | `unique: true`, partial non-empty string | Unique public payment reference |
| `{ buyerEmail: 1, orderIdempotencyKeyHash: 1 }` | `unique: true`, partial non-empty string digest | Tie one payment attempt to the B4 Order request identity |
| `{ stripeCheckoutIdempotencyKey: 1 }` | `unique: true`, partial non-empty string | Prevent duplicate external Checkout Sessions |
| `{ stripeCheckoutSessionId: 1 }` | `unique: true`, `partialFilterExpression: { stripeCheckoutSessionId: { $type: "string" } }` | Unique Checkout Session lookup; multiple pending attempts without an assigned ID do not conflict |
| `{ stripePaymentIntentId: 1 }` | `unique: true`, `partialFilterExpression: { stripePaymentIntentId: { $type: "string" } }` | Unique PaymentIntent lookup; multiple attempts without an ID do not conflict |
| `{ processedStripeEventIds: 1 }` | `unique: true`, partial string array entries | Global webhook event deduplication (no sixth event collection) |
| `{ orderId: 1, createdAt: -1 }` | — | Payment attempt lookup/history for one Order |
| `{ buyerEmail: 1, createdAt: -1 }` | — | Buyer payment history, newest first |
| `{ operatorEmail: 1, createdAt: -1 }` | — | Operator sales/payment history, newest first |
| `{ status: 1, createdAt: -1 }` | — | Payment status monitoring and reconciliation |
| `{ processedStripeEventIds: 1 }` | — | Find payments that already processed a given Stripe event ID (multikey index) |

**Why partial indexes for Stripe IDs:** a pending payment attempt is created before Stripe returns a Checkout Session ID, and PaymentIntent IDs arrive later (or never for abandoned sessions). A plain unique index would allow only one document missing the key. The partial unique indexes index a field only when its BSON type is `string`, so any number of attempts without the identifier coexist, while two documents can never share the same non-null identifier. Schema validation rejects blank strings, so they cannot slip into the index. `stripeCustomerId` and `stripeRefundId` are intentionally not unique.

## 6. Explicit Index Initialization (Non-Destructive)

- Normal runtime connections set `autoIndex: false` and `autoCreate: false`; tests therefore cannot accidentally create indexes, and the deployed app relies on the explicit step.
- Script: `server/src/scripts/initIndexes.ts`.
  - Development: `npm run db:indexes` (runs with `tsx`).
  - Production build: `npm run db:indexes:prod` (runs compiled `dist/scripts/initIndexes.js` after `npm run build`).
- Behavior: checks `MONGODB_URI`, connects once with the shared options, calls `Model.createIndexes()` for all five models in order, logs the collection name and declared index count, then closes the connection. Failures set a non-zero exit code and log only a sanitized error label.
- **Never destructive:** it uses `createIndexes()` only. It never calls `syncIndexes()`, `cleanIndexes()`, `dropIndexes()`, `drop()`, `deleteMany()` or `dropDatabase()`. Existing indexes that are not declared in a schema are left untouched; missing declared indexes are built. Conflicting existing data (for example duplicate emails before a unique index exists) makes creation fail safely rather than deleting data.
- Index initialization does not seed data and does not create any collection beyond what the five models' indexes require.
- **B5 Payment index migration:** `npm run db:migrate:payments` performs a duplicate/malformed-data preflight, removes only the known legacy non-unique `processedStripeEventIds_1` index, and creates the declared Payment indexes. It changes no documents or collections, is safe to rerun, and is a deliberate operator-invoked migration; it is not run automatically at application startup.
- **Migration order:** run `npm run db:migrate:payments` before `npm run db:indexes` when upgrading a database that has the legacy non-unique webhook-event index; otherwise that conflicting index can prevent creation of the new unique partial index. After Payment migration succeeds, run `npm run db:indexes` to preflight and create any remaining declared indexes. Both commands are explicit, resumable, and must be run only against the intended database after backups and the documented data preflight.

## 7. BetterAuth User Collection Compatibility

BetterAuth is **not initialized in Prompt 02**, but the data layer is prepared for it:

- **One collection only:** `users`. The Mongoose `User` model explicitly targets `users`; it will never create a `user` or `users_duplicate` style collection.
- **Planned BetterAuth mapping:** the future authentication phase will configure BetterAuth's MongoDB adapter to use the same `users` collection through its configurable user model mapping (`user.modelName` set to `"User"`/the `users` collection; plus `additionalFields` for the application fields). That configuration must be verified against the installed BetterAuth version when implemented. Do not initialize a second user model or collection.
- **Base fields required by BetterAuth:** `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt` (and `_id`) already exist with compatible types/defaults. Password hashes are not stored on `users`; BetterAuth's email/password flow stores credentials in its own supporting `account` collection.
- **Application fields expected via `additionalFields`:** `role`, `phone`, `district`, `address`, `farmName`, `isVerified`. They are defined on the Mongoose schema so both BetterAuth (when configured with `additionalFields`) and Mongoose read/write the same document shape.
- **Supporting collections:** BetterAuth may create its own session, account and verification collections later. Those are authentication-support collections, are excluded from the five-application-collection limit, and must not contain KrishiHaat business data.
- **Single source of truth:** both Client-side BetterAuth (server-side Next.js integration) and Express/Mongoose resolve `users.email` to the same unique identity. No code in this prompt integrates BetterAuth itself.

## 8. Stripe Identifiers and Payment Attempt Semantics

- **Stripe identifiers on `payments`:** `stripeCheckoutSessionId`, `stripePaymentIntentId`, `stripeCustomerId`, `stripeRefundId`; plus Stripe reporting fields `stripePaymentStatus`, `paymentMethodType`.
- **When optional:** all four identifiers are optional at schema level because a payment attempt starts as `pending` before Checkout Session creation, the PaymentIntent and customer arrive later (if at all), and `stripeRefundId` is stored only when a refund is actually created. Blank strings are rejected.
- **Uniqueness:** Checkout Session ID and PaymentIntent ID are unique when present through partial unique indexes (Section 5.5). PaymentIntent ID availability depends on the Stripe flow; the database enforces uniqueness as soon as a value is stored.
- **One initial attempt:** the unique `orderId` index permits one initial Payment per Order. An expired/failed attempt is not silently replaced; a future reattempt endpoint needs separate policy approval.
- **Idempotency storage:** `processedStripeEventIds` lives on each payment document and has a unique partial multikey index. There is no `stripe_events` collection. Atomic `$addToSet` plus the transaction prevents repeated webhook delivery from applying state or stock changes twice.
- **B5 test-mode implementation:** Checkout, buyer payment history/status, raw-body signature verification, payment state updates, and paid-webhook stock claims are implemented. Live Checkout and refund creation remain disabled/unimplemented.

## 9. B5 Transaction and Webhook-Idempotency Behavior

The implementation follows these constraints without introducing new collections:

1. **Checkout:** authenticate the buyer and owner-check the existing pending/unpaid Order. Require an open/future Batch and sufficient current stock, calculate BDT minor units from the trusted Order total, save one Payment attempt plus its Stripe idempotency key before the external call, and persist the returned Checkout Session ID, URL, and expiry before returning. No stock reservation occurs.
2. **Test-only eligibility:** accept only `sk_test_` credentials, `STRIPE_CURRENCY=bdt`, and an explicit test account whose Account/Country Spec verifies BDT presentment and settlement. Live keys and currencies fail closed; live Checkout remains disabled.
3. **Webhook signature verification:** the route is mounted before global JSON parsing and uses exact raw request bytes. Invalid signatures are rejected; secrets and raw webhook payloads are not logged.
4. **Idempotency and validation:** match Payment/Order using signed Stripe event metadata and persisted IDs; verify the Session/PaymentIntent, amount, BDT currency, references, and event type. A unique partial event-ID index and transaction protect against retries and out-of-order events.
5. **Atomic stock claim:** after verified successful payment only, claim `Order.settledPaymentId` and decrement stock with `{_id,status:"open",harvestDate:{$gt:now},availableKg:{$gte:quantityKg}}` and `$inc:{availableKg:-quantityKg}` in one MongoDB transaction. If the stock claim fails, mark the Order `cancelled/refund_pending` and preserve the captured Payment; do not claim a refund occurred. A duplicate capture is tracked separately and never decrements stock.
6. **Refunds:** no refund creation or refund-confirmation webhook is implemented. A Payment becomes `refunded` only after actual Stripe confirmation; reconciliation may remain `refund_pending`.
7. **Unknown Checkout result:** retry only the same persisted Stripe idempotency key/parameters within the conservative 23-hour window. Beyond that, fail closed for manual reconciliation. Expired sessions do not create a replacement attempt.

## 10. Validation and Tests

- **Unit tests** (`server/tests/unit/`, no database required):
  - `user.model.test.ts` — required fields, email rules, roles/enum, defaults, public-registration role restriction.
  - `crop.model.test.ts` — required fields, category enum (all six), `isActive` default/override.
  - `batch.model.test.ts` — required fields, status enum (no `Sold Out`), quantity/price/delivery validation, creation `availableKg === totalKg` rule, `availableKg <= totalKg`, computed sold-out virtual/helper.
  - `order.model.test.ts` — required snapshots, status/payment-status enums, quantity/price/delivery validation, server-side `totalAmount` recalculation/override.
  - `payment.model.test.ts` — required fields, payment status enum, BDT amount vs integer minor-unit `amount`, lowercase currency, blank optional Stripe IDs rejected, one-attempt index, `processedStripeEventIds` uniqueness/default fresh arrays, email validation.
  - `indexes.test.ts` — exact declared index set for all five collections (including unique and partial-unique definitions) and no duplicates.
  - `mappings.test.ts` — five model names/collections, explicit `collection` mapping, `ref` relationships, timestamps, absence of `tranId`, computed Sold Out behavior.
  - `health.test.ts` — connection options (no URI, bounded/pooled, `dbName` from env), `/health` `200` and `/health/ready` `503` without a DB, no secret exposure, 404 regression.
- **Optional integration tests** (`server/tests/integration/`, `npm run test:db`):
  - Skipped unless `MONGODB_TEST_URI` is set to a dedicated test database URI whose path name ends in `_test`; the test overrides connection env before loading app modules and never uses `server/.env` credentials or production data.
  - The payment integration suite verifies buyer ownership, stable Checkout replay, unknown-result reconciliation, webhook signature/amount/metadata checks, duplicate/out-of-order events, payment history privacy, and concurrent stock claims. It skips without `MONGODB_TEST_URI` and a replica-set deployment; cleanup deletes only records created by the run, never collections/indexes.
- **No fresh database credentials were used for Atlas connectivity verification**; the Atlas credentials shared in chat were not used for a live connection test. The optional integration test and live server flow were verified locally against an ephemeral, disposable MongoDB 8.0.12 instance instead.

## 11. Deliberately Not Implemented in Prompt 02

BetterAuth setup; registration/login/Google auth; JWT/role middleware; crop, batch, order, payment or dashboard APIs/UI; Stripe Checkout Sessions, webhooks, refund jobs or SDK calls; Gemini integration; seed data; final application UI. Any sixth application collection remains prohibited.
