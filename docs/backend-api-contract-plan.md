# KrishiHaat — Backend API Contract Plan

**Status:** B4 Buyer Orders, B5 test-mode payment lifecycle, and B6A operator/admin dashboard APIs are implemented; remaining contracts are proposals
**Scope:** API contracts and implementation boundaries.  
**Evidence reviewed:** `docs/ui-audit-report.md`, all relevant exports in `docs/Krisihat_UI/`, `docs/architecture.md`, `docs/database-design.md`, `docs/assignment-requirements.md`, `KrishiHaat_Full_Architecture_and_A_to_Z_Plan_Stripe.md`, the complete `server/src/` inventory, and the current Phase 01/02 client implementation.

> Paths marked as implemented reflect completed backend phases. Remaining paths are proposals unless explicitly marked existing. The Next.js BetterAuth handler is separate from the Express API.

## 1. Executive Summary

The server provides five Mongoose models, token verification, role/ownership helpers, environment validation, readiness/liveness endpoints, and completed routers for crops, batches, admin users, B4 Buyer orders, and the B5 test-mode payment lifecycle. AI, upload, dashboard aggregate, and Express profile routes remain unimplemented.

Contracts below retain the existing model field names and persisted enums. They propose a consistent JSON contract, stable error codes, server-side pagination, ownership rules, and the minimum model/index changes needed by the mockups. They do not treat Stitch sample rows or IDs as real data.

### High-priority blockers

1. **Authentication email delivery:** `sendResetPassword` and its transport belong in the Next.js BetterAuth server configuration in `client/`; they are not configured. Reset expiry and single-use behavior need explicit configuration and verification.
2. **Stripe merchant/currency eligibility:** Stripe live Checkout remains disabled. Test Checkout also fails closed unless an explicit `sk_test_` key, account ID, BDT configuration, and account-specific BDT presentment/settlement eligibility are verified.
3. **B4/B5 payment boundary:** B4 creates pending/unpaid Orders only. B5 creates one initial Payment attempt for an existing Order, persists/reuses its Checkout Session, and performs the paid-webhook atomic stock claim; B5 does not reserve stock or create refunds.
4. **Contract compatibility:** Phase 01 already fetches `GET /api/batches?limit=6` and requires top-level `batches` and `total`. Preserve that shape.
5. **Human-readable references:** Stitch displays order/payment/batch codes, but the models only have MongoDB `_id`s.

## 2. Existing Backend Capability Inventory

### 2.1 Existing Express endpoints

| Method / path | Access | Actual behavior and response | Status |
|---|---|---|---|
| `GET /health` | Public | `200 { "status":"ok", "service":"krishihaat-server", "environment":"development", "uptimeSeconds":0, "timestamp":"<ISO-8601>" }` | Implemented |
| `GET /health/ready` | Public | `200 { "status":"ready", "service":"krishihaat-server", "database":"connected", "timestamp":"<ISO-8601>" }`; `503` with `"status":"not_ready"` and a coarse DB state otherwise | Implemented |
| `GET /api/orders/my` | `verifyToken` + `verifyUser` | Paginated list filtered by the authenticated buyer; `latestPayment:null` until B5 | Implemented B4 |
| `GET /api/orders/:id` | `verifyToken` + `verifyUser` | Own order only; `payments:[]` until B5 | Implemented B4 |
| `POST /api/orders` | `verifyToken` + `verifyUser` | Idempotent pending/unpaid Order only; no Payment, Checkout, or stock reservation | Implemented B4 |
| `POST /api/orders/:id/checkout-session` | `verifyToken` + `verifyUser` | Reuse or create the Order's single test-mode Checkout attempt | Implemented B5 |
| `GET /api/payments/my` | `verifyToken` + `verifyUser` | Paginated buyer-owned Payment history and canonical BDT summary | Implemented B5 |
| `GET /api/payments/status` | `verifyToken` + `verifyUser` | Read persisted status for an owned test Checkout Session | Implemented B5 |
| `POST /api/payments/stripe/webhook` | Stripe signature, no Bearer | Verify raw-body signature and process test events | Implemented B5 |
| `POST /api/ai/chat` | `verifyToken` + `verifyAiAccess` | Gemini chat for buyers, operators, and admins, grounded in bounded active/future Batch records | Implemented B7 |
| `GET /api/operator/stats` | `verifyToken` + `verifyOperator` | Operator-only batch, inventory, order and canonical-payment aggregates | Implemented B6A |
| `GET /api/admin/stats` | `verifyToken` + `verifyAdmin` | Admin user, batch, order, chart and canonical-payment aggregates | Implemented B6A |
| `GET /api/admin/batches` | `verifyToken` + `verifyAdmin` | Paginated/searchable admin batch list with soldKg and verification summary | Implemented B6A |
| `GET /api/admin/batches/:id` | `verifyToken` + `verifyAdmin` | Read-only admin batch detail and aggregate counts; no buyer PII | Implemented B6A |
| `GET /api/admin/payments` | `verifyToken` + `verifyAdmin` | Paginated buyer-owned transaction attempts, canonical BDT and processor-currency summaries | Implemented B6A |
| `GET /api/admin/payments/:id` | `verifyToken` + `verifyAdmin` | Safe admin payment/order/buyer/operator detail with full processor identifiers | Implemented B6A |
| Any unmatched request | Public | `404 { "success":false, "message":"Route not found: METHOD /path" }` | Implemented fallback |

Express installs CORS, mounts the raw-body Stripe webhook route **before** `express.json({ limit: "1mb" })`, then health, catalog, crop-admin, operator-batch, admin-user, Buyer order/Checkout, and Buyer payment routes before not-found/error handling. Remaining proposed endpoints are not implemented.

### 2.2 Existing auth and authorization facilities

- Next.js mounts BetterAuth at `client/src/app/api/auth/[...all]/route.ts`; sign-in/email, sign-up/email, get-session, token, sign-out, and update-user are served by BetterAuth, not by Express.
- `client/src/lib/auth.ts` enables email/password and public Google OAuth only when configured. Public role assignment is restricted by its policy hook to `user` / `operator`, and operator accounts start with `isVerified:false`.
- BetterAuth has no reset-email callback configured. `sendResetPassword` and email transport must be added to the Next.js BetterAuth server configuration under `client/`, not to an Express password-reset API.
- Express `verifyToken` validates an EdDSA JWT against BetterAuth's public JWKS, reloads the user by JWT subject, and reads current role and verification from MongoDB. Role claims are not authoritative for permissions.
- `verifyUser`, `verifyOperator`, `verifyAdmin`, `requireVerifiedOperator`, and `assertResourceOwner` exist. The server error handler returns `{ success:false, message }` and includes a stable `code` when an `AppError` provides one.
- Completed B1/B3/B4 Express routes use these facilities for catalog, management, and Buyer order operations; remaining proposals are identified by their phase and access requirements.

The BetterAuth endpoint schemas in the installed auth package define:

| Method / path | Request | Native success response | Current qualification |
|---|---|---|---|
| `POST /api/auth/request-password-reset` | `{ "email":"buyer@example.com", "redirectTo":"https://client.example/reset-password" }` (`redirectTo` optional) | `{ "status":true, "message":"..." }` | Handler path exists, but no `sendResetPassword` callback or mail transport is configured. Do not treat an HTTP success as proof of email delivery. |
| `GET /api/auth/reset-password/:token?callbackURL=...` | Token in path; required callback URL | Redirect flow; BetterAuth callback obtains/validates reset token | Real usable link depends on configured email callback and expiry policy. |
| `POST /api/auth/reset-password` | `{ "newPassword":"...", "token":"..." }` (BetterAuth also supports token query input) | `{ "status":true }` | Endpoint schema exists; token issuance/delivery is not configured. |

These are BetterAuth-native response shapes, not Express API responses. The reset email must use an application-owned callback URL with strict origin/path allowlisting, never an arbitrary redirect target. The request response must not vary in a way that reveals whether the email is registered.

### 2.3 Existing models and relevant indexes

| Model / collection | Persisted fields and relationships | Existing indexes |
|---|---|---|
| `User` / `users` | `name,email,emailVerified,image?,role,phone?,district?,address?,farmName?,isVerified,createdAt,updatedAt`; role is `user|operator|admin`; `isVerified` is a boolean, not an approval-state enum | Unique `email`; `{ role, isVerified }` |
| `Crop` / `crops` | `name,category,image,season,description,isActive,createdAt,updatedAt`; six categories: Fruit, Vegetable, Rice & Grain, Fish, Honey & Dairy, Spice | Unique `name`; `{ category, isActive }` |
| `Batch` / `batches` | Crop reference `cropId`; snapshots `cropName,category,operatorName,operatorEmail,farmName`; product fields `title,description,image,district,harvestDate,totalKg,availableKg,pricePerKg,minOrderKg,deliveryCharge`; lifecycle `status` | `{ cropId }`, `{ status, harvestDate }`, `{ category, district }`, `{ pricePerKg }`, `{ operatorEmail, createdAt:-1 }`, `{ availableKg }` |
| `Order` / `orders` | `batchId`; optional legacy-compatible `batchRef`; batch/crop/operator/buyer/delivery/price snapshots; `quantityKg,totalAmount,status,paymentStatus`; `idempotencyKey` and `idempotencyRequestHash` on B4-created orders; statuses `pending|confirmed|dispatched|delivered|failed|cancelled`, payment `unpaid|paid|refund_pending` | Partial unique `{ buyerEmail, idempotencyKey }`; `{ buyerEmail, createdAt:-1 }`, `{ batchId, status }`, `{ batchId, createdAt:-1 }`, `{ operatorEmail }`, `{ paymentStatus }`, plus existing partial unique reference/settlement indexes |
| `Payment` / `payments` | One initial attempt per Order; immutable `paymentRef`; B4 order idempotency digest; Stripe Checkout idempotency key/state, Session ID/URL/expiry; BDT amount, payment state, refund/capture disposition, processed event IDs; buyer/operator/crop snapshots | Unique `orderId`, partial unique payment ref/idempotency/session/PaymentIntent identifiers, unique partial webhook-event dedupe, and buyer/operator/status history indexes |

All five models declare timestamps. Batch `availableKg` is bounded from `0` to `totalKg` and creation sets it equal to `totalKg`; `totalKg` and order quantity are positive whole numbers. Price and delivery values are finite BDT amounts (price > 0, delivery >= 0). Order totals are recomputed by the model as `quantityKg * pricePerKg + deliveryCharge`.

### 2.4 Confirmed absence

The B4 Buyer order routes and B5 Checkout/payment-history/status/webhook routes are implemented in Sections 6.3–6.8 and 9. Refund creation, AI, uploads, dashboards, and Express profile APIs remain unimplemented. Stripe live Checkout remains disabled.

## 3. Shared Contract Conventions

### 3.1 Authentication and response format

- Protected routes require exactly one `Authorization: Bearer <JWT>` accepted by existing `verifyToken`. Role requirements are stated per endpoint. Use database-backed `req.user` values for identity.
- Responses below are proposed JSON contracts. Existing routes do **not** use these success wrappers; keep health routes unchanged.
- Successful proposed data endpoints use `{ "success":true, "data": ... }`, except public batch listing which deliberately retains the Phase 01 top-level shape:

```json
{
  "batches": [],
  "total": 0,
  "page": 1,
  "limit": 6,
  "totalPages": 0
}
```

- Dates are UTC ISO-8601 strings. MongoDB `ObjectId`s are serialized as strings. Never serialize password hashes, sessions, auth accounts, JWTs, secret keys, or internal stack traces.
- Monetary values in catalog/orders/analytics are numeric BDT major units. `Payment.amount` is the integer minor-unit Stripe amount; do not label it BDT unless its currency is BDT. `orderAmountBdt` remains the BDT accounting source of truth.

### 3.2 Proposed error envelope

New business endpoints should standardize on:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "One or more fields are invalid.",
  "details": [{ "field": "quantityKg", "issue": "Must meet the batch minimum." }]
}
```

`details` is omitted when there are no safe field details. Never expose stack traces, Mongo query details, Stripe/Gemini provider payloads, user existence, tokens, or secret values in production. This adds stable `code` support not currently present in Express's `AppError` response.

| HTTP | Proposed code | Usage |
|---|---|---|
| `400` | `VALIDATION_ERROR`, `INVALID_QUERY`, `INVALID_ID`, `INVALID_TRANSITION` | Invalid body/query/identifier/state change |
| `401` | `AUTHENTICATION_REQUIRED`, `INVALID_TOKEN`, `TOKEN_EXPIRED` | Missing/invalid Bearer token |
| `403` | `FORBIDDEN`, `OPERATOR_NOT_VERIFIED` | Wrong role, not owner where policy chooses 403, unverified operator |
| `404` | `NOT_FOUND` | Missing resource; use indistinguishable `404` for another user's private resource |
| `409` | `CONFLICT`, `DUPLICATE_RESOURCE`, `INSUFFICIENT_STOCK`, `STALE_UPDATE` | Unique collision, stock/state race, stale optimistic update |
| `413` | `FILE_TOO_LARGE` | Upload exceeds policy |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | Upload is not an allowed image type |
| `429` | `RATE_LIMITED` | AI or abuse limit; include `Retry-After` |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |
| `503` | `DEPENDENCY_UNAVAILABLE`, `PAYMENTS_UNAVAILABLE`, `AI_UNAVAILABLE` | DB/JWKS/Stripe/Gemini/email dependency unavailable |

### 3.3 List pagination and filtering

All proposed list APIs accept `page` (1-based, default 1) and `limit` (bounded; default 9, maximum 100 unless specified). Invalid negative, fractional, non-numeric, or over-limit values return `400 INVALID_QUERY`; they are not silently coerced. Search/filter/sort executes in MongoDB before pagination. Changing a filter resets the client page to 1.

Paginated `data` contains:

```json
{
  "items": [],
  "pagination": { "page": 1, "limit": 9, "total": 0, "totalPages": 0 }
}
```

The public batch list is the intentional exception above (`batches`, `total`, `page`, `limit`, `totalPages` top-level).

### 3.4 Proposed input bounds to approve

The Mongoose schemas trim many strings but do not define maximum lengths for most of them. These are proposed API limits, not existing model guarantees: `search` <= 100 chars; `name` 2–100; crop name <= 100; batch title <= 160; batch/crop description <= 2,000; season <= 80; district is one of the canonical 64; address <= 500; phone must satisfy the existing Bangladesh mobile rule; image URL <= 2,048 and must use the approved storage origin. Reject invalid values with `400 VALIDATION_ERROR` before DB writes. Exact field limits and URL-vs-upload behavior require approval; enforce them both at request boundary and in relevant schemas where appropriate.

## 4. Status Vocabulary and State Rules

Never persist presentation labels such as “Open for Pre-order,” “Completed,” “Sold Out,” “Limited Stock,” or “Pending Verification” in place of current enum values.

| Entity | Stored status | API/UI presentation |
|---|---|---|
| Batch | `open` | “Pre-order Open” if stock > 0; “Sold Out” if `availableKg===0` |
| Batch | `dispatched` | “Dispatched” |
| Batch | `delivered` | “Delivered” |
| Batch | `cancelled` | “Cancelled” |
| Order | `pending` | Payment/order is awaiting result; do not imply confirmed inventory |
| Order | `confirmed` | “Confirmed” |
| Order | `dispatched` | “Dispatched” |
| Order | `delivered` | Buyer screen may show “Completed” only as a display alias; operator/admin show “Delivered” |
| Order | `failed` | “Failed” |
| Order | `cancelled` | “Cancelled”; if charged, show “Refund Pending” separately |
| Order payment | `unpaid` | “Unpaid” or checkout pending/failed per Payment attempt |
| Order payment | `paid` | “Paid” |
| Order payment | `refund_pending` | “Refund Pending”; never imply refunded |
| Payment | `pending` | “Pending” |
| Payment | `succeeded` | “Successful” |
| Payment | `failed` | “Failed” |
| Payment | `cancelled` | “Cancelled” |
| Payment | `refund_pending` | “Refund Pending”; Stripe may still report that the charge was captured |
| Payment | `refunded` | “Refunded” only after confirmed Stripe refund |

For Operators only, current `User.isVerified=false` means **Pending** and `true` means **Verified**. The boolean cannot represent Rejected/Not Approved. Buyer/admin roles are outside this operator workflow; show Not Applicable by role, not by interpreting their boolean. A distinct rejected state requires an approved schema extension.

Batch transition matrix from the specification: `open -> dispatched`, `open -> cancelled`, `dispatched -> delivered`; `delivered` and `cancelled` are terminal. Only the owning operator can transition. Cancelling updates affected orders and payment-refund state transactionally; actual Stripe refund creation is not currently specified or implemented.

### 4.1 Revenue accounting rules

Apply these definitions consistently to buyer, operator, and admin summaries. Every total uses the same date/filter scope:

- **Gross successful payments (BDT):** sum `orderAmountBdt` for the one canonical Payment referenced by `Order.settledPaymentId` per distinct Order. The first paid webhook atomically claiming the order is canonical; a later successful attempt for that order is duplicate-capture exposure, never another sale. For legacy data without this reference, backfill one canonical successful Payment per Order (earliest `createdAt`, stable tie-break by `_id`) after duplicate review.
- **Captured Stripe amounts:** report actual captured Payment `amount` totals grouped by `currency`, counting each distinct Payment attempt whose verified Stripe state indicates funds were captured (including an extra capture awaiting refund). This processor-cash view can include duplicate captures and is not interchangeable with BDT sales.
- **Refunded amount (BDT):** sum BDT order value only for canonical payments whose full Stripe refund is confirmed and persisted as `refunded`. Partial refunds are unsupported until refund amount/currency fields are added.
- **Net collected (BDT):** gross successful payments minus confirmed refunded amount. Do not subtract `refund_pending` before the provider confirms a refund.
- **Refund-pending total (BDT):** `refundPendingBdt` sums one canonical order amount per distinct order whose order/payment state is `refund_pending`. Track pending refunds for extra captured attempts separately as `duplicateCaptureRefundPendingBdt`; `totalRefundPendingBdt` is their sum. Each distinct captured attempt that independently requires a refund is a real liability, but must not be counted as another sale.
- **Duplicate-capture exposure (BDT):** sum additional captured attempts beyond the canonical Payment for an Order; report separately for reconciliation, not as another sale.

For processor-cash reconciliation, also report confirmed `refundedAmountsByCurrency` and `netCapturedAmountsByCurrency`; use the captured attempt's processor currency/minor units, and include all distinct captures/refunds, including duplicate attempts. Never add BDT order values to Stripe minor-unit amounts. When processor currency is not BDT, keep totals grouped by currency; no implicit FX conversion.

## 5. Public Catalog

### 5.1 Endpoint inventory

| Method / path | Auth | Purpose |
|---|---|---|
| `GET /api/batches` | Public | Searchable/filterable/paginated public catalog; required by Phase 01 at `?limit=6` |
| `GET /api/batches/:id` | Public | Batch details, including operator verification presentation |
| `GET /api/batches/:id/related` | Public | Related harvest cards (proposed; avoids inventing gallery images) |
| `GET /api/crops` | Public; admin variant authenticated | Active crop options for public facets/operator forms; admin can request inactive crops |

### 5.2 `GET /api/batches`

**Query:** `search`, `category`, `district`, `sort`, `page`, `limit`. `sort` accepts `price-asc|price-desc|harvest-asc|recommended`; recommend `harvest-asc` as default, but “recommended” needs an explicit ranking rule before enabling. `limit=6` must be honoured for the current homepage request. Browse pages default to 9.

**Rules:** Search only batch `title` and `cropName` (escaped, bounded input; never compile arbitrary user regex). Category must match the six `CROP_CATEGORIES`; district must be a recognized Bangladesh district if the server adopts the existing 64-district client list. Public default should include current `open` batches and retain sold-out open batches so the UI can label them; past-harvest visibility needs approval. Results sort deterministically with `_id` as tie-breaker.

**Response example:**

```json
{
  "batches": [{
    "_id": "665000000000000000000001",
    "batchRef": "KH-B-2026-7K3M9Q",
    "cropId": "665000000000000000000002",
    "cropName": "Mango",
    "category": "Fruit",
    "title": "Himsagar Mango Harvest",
    "description": "Harvest description",
    "image": "https://cdn.example.invalid/batches/image.webp",
    "district": "Rajshahi",
    "harvestDate": "2027-06-15T00:00:00.000Z",
    "totalKg": 500,
    "availableKg": 450,
    "pricePerKg": 120,
    "minOrderKg": 5,
    "deliveryCharge": 80,
    "status": "open",
    "isSoldOut": false,
    "operatorName": "Operator display name",
    "farmName": "Farm group",
    "operatorVerified": true,
    "createdAt": "2026-12-20T08:00:00.000Z",
    "updatedAt": "2026-12-20T08:00:00.000Z"
  }],
  "total": 1,
  "page": 1,
  "limit": 6,
  "totalPages": 1
}
```

`batchRef` and `operatorVerified` are proposed additions/joins, not existing `Batch` fields. `operatorVerified` is read from the matching `User` record; do not claim verified status based on batch data. Existing Phase 01 needs `_id,title,district,farmName,image,harvestDate,availableKg,pricePerKg,status`; it reads top-level `batches` and `total`.

**Errors:** `400 INVALID_QUERY` for invalid filters/sort/pagination; `503 DEPENDENCY_UNAVAILABLE` for database outage.

**Relationships/indexes:** Batch -> Crop by `cropId`; operator by normalized `operatorEmail`. Existing indexes support some filters, but the compound default public query/sort and text search may need `{ status:1, harvestDate:1, _id:1 }` and a measured search strategy. Do not add a text index until substring/prefix semantics and query plans are chosen.

### 5.3 `GET /api/batches/:id`

**Auth:** Public. **Params:** Mongo ObjectId or approved `batchRef` format (see Section 13). **Response:** `{ "success":true, "data": { ...batch detail fields from 5.2, "operatorVerified":true } }`.

**Validation/errors:** malformed id -> `400 INVALID_ID`; absent or not-public -> `404 NOT_FOUND`; DB outage -> `503`. Public serializer must omit operator email and all buyer/order data. Eligibility is calculated from stored `status`, `availableKg`, and server time; this endpoint does not reserve stock.

**UI/model mismatch:** Stitch gallery thumbnails are fabricated and Batch has only one `image`; show the one real image, not invented gallery URLs. “Order closing date,” seasonal story, and farm narrative have no model fields; derive only where explicitly approved or omit.

### 5.4 `GET /api/batches/:id/related`

**Auth:** Public. **Query:** `limit` default 3, max 6. **Response:** `{ "success":true, "data": { "items":[BatchSummary...] } }`.

Only return other public batches (not same `_id`), optionally same category, deterministic harvest-date order. Empty `items` is valid. Existing model indexes `category,district` and `status,harvestDate` can help; query plan should be checked. This route is proposed because related cards are a distinct UI dependency; alternatively the client may use `GET /api/batches?category=...&limit=3` and filter out current item, subject to approval.

### 5.5 `GET /api/crops`

**Auth:** Public requests see active crops only. `includeInactive=true` requires `verifyToken` + `verifyAdmin`. **Query:** optional `category`, `search`, `page`, `limit`, `sort=name-asc|name-desc` (default name ascending).

**Response:** `{ "success":true, "data": { "items":[{"_id":"...","name":"Mango","category":"Fruit","image":"https://...","season":"Summer","description":"...","isActive":true}], "pagination":{...} } }`.

**Errors:** invalid category/query -> `400`; unauthorized inactive request -> `401/403`. Existing `Crop` fields include required `description`, while the Admin form export omits it; the form or API must provide it. Existing indexes cover unique name and `{category,isActive}`.

## 6. Buyer Profile, Orders, Payments, and Pre-order

### 6.1 Endpoint inventory

| Method / path | Auth | Purpose |
|---|---|---|
| BetterAuth `GET /api/auth/get-session` | BetterAuth session | Read own profile/session |
| BetterAuth `POST /api/auth/update-user` | BetterAuth session | Update permitted profile fields |
| `GET /api/orders/my` | `verifyToken` + `verifyUser` | Paginated buyer order list |
| `GET /api/orders/:id` | `verifyToken` + `verifyUser` | Own order details; B4 has no payment attempts or status timeline |
| `POST /api/orders` | `verifyToken` + `verifyUser` | **B4:** create a pending/unpaid Order only; no Payment or Checkout |
| `POST /api/orders/:id/checkout-session` | `verifyToken` + `verifyUser` | **B5:** one test-mode attempt for an owned pending Order |
| `GET /api/payments/my` | `verifyToken` + `verifyUser` | **B5:** buyer payment-attempt history |
| `GET /api/payments/status` | `verifyToken` + `verifyUser` | **B5:** persisted result-page status by test Checkout Session |
| `POST /api/payments/stripe/webhook` | Stripe signature, no Bearer | **B5:** test-mode raw-body webhook processing |

### 6.2 Profile contract (existing BetterAuth, not Express)

BetterAuth exposes the session and update-user through the existing auth handler. Session fields come from the configured user record. Updates may include `name,phone,district,address,farmName`; `role` and `isVerified` are forbidden. Email and role remain read-only in the profile UI. `image` is not a supported upload contract.

The BetterAuth session/JWT user includes `createdAt` only if the installed BetterAuth session projection exposes it; verify before relying on account-created metadata. Do not create a duplicate Express profile route without deciding which service owns profile state.

### 6.2.1 Password recovery configuration contract

The already-mounted BetterAuth route paths are not proposed Express routes. The email callback and transport are configured in `client/src/lib/auth.ts` and its server-only Next.js runtime configuration. No Express password-reset endpoint is proposed. After real delivery is configured:

- `POST /api/auth/request-password-reset` accepts `{ "email":"buyer@example.com", "redirectTo":"https://<approved-client-origin>/reset-password" }`; BetterAuth's native result shape is `{ "status":true, "message":"..." }`.
- Configure BetterAuth's `sendResetPassword` callback to deliver a real URL containing the server-issued token. Keep provider credentials server-only in the Next.js server environment (never `NEXT_PUBLIC_*`); email transport errors must be logged safely and must not echo provider details.
- `POST /api/auth/reset-password` accepts `{ "newPassword":"NewPassword1!", "token":"<server-issued-token>" }` and native success is `{ "status":true }`.
- Proposed password policy: 8–128 chars, at least one uppercase, lowercase, number, and special character. Enforce in auth configuration and server handler, not only in the UI.
- Configure and verify 30-minute expiration and one-time consumption. Do not claim either property based only on mockup copy; confirm the installed BetterAuth version's configured behavior with integration tests.
- Request response and timing must not disclose email existence. BetterAuth must return an enumeration-resistant generic result; the client may show “If an account exists…” only after that generic request result, not as evidence that delivery happened.

### 6.3 `GET /api/orders/my`

**Query:** `search`, `status`, `paymentStatus`, `from`, `to`, `sort=created-desc|created-asc|harvest-asc` (default `created-desc`), `page`, `limit` (default 9, maximum 100). Search public `orderRef`/Mongo id, `batchTitle`, or `cropName`. Date bounds are ISO dates and inclusive in UTC.

**Response:**

```json
{
  "success": true,
  "data": {
    "items": [{
      "_id": "665000000000000000000010",
      "orderRef": "KH-ORD-2026-K4Q7P2",
      "batchId": "665000000000000000000001",
      "batchRef": "KH-B-2026-7K3M9Q",
      "batchTitle": "Himsagar Mango Harvest",
      "cropName": "Mango",
      "image": "https://cdn.example.invalid/batches/image.webp",
      "harvestDate": "2027-06-15T00:00:00.000Z",
      "farmName": "Farm group",
      "quantityKg": 10,
      "pricePerKg": 120,
      "deliveryCharge": 80,
      "totalAmount": 1280,
      "status": "pending",
      "paymentStatus": "unpaid",
      "latestPayment": null,
      "createdAt": "2026-12-20T08:00:00.000Z",
      "updatedAt": "2026-12-20T08:00:00.000Z"
    }],
    "pagination": { "page": 1, "limit": 9, "total": 1, "totalPages": 1 }
  }
}
```

Filter exclusively by `req.user.email`; never accept buyer email from query/body. In B4, return `latestPayment: null` because no Payment attempts exist; do not query or fabricate payment history. B5 may return the latest real payment summary after that phase creates attempts. Invalid filters -> `400`; no matches -> empty list, `200`; other buyers' data is excluded. Existing buyer/createdAt index applies; add compound indexes only after measuring actual filters.

### 6.4 `GET /api/orders/:id`

**B4 response:** `{ "success":true, "data": { "order": { "_id":"...", "orderRef":"KH-ORD-...", "batchId":"...", "batchRef":"...", "batchTitle":"...", "cropName":"...", "image":"...", "harvestDate":"...", "farmName":"...", "buyerName":"...", "buyerPhone":"...", "deliveryAddress":"...", "deliveryDistrict":"...", "quantityKg":10, "pricePerKg":120, "deliveryCharge":80, "totalAmount":1280, "status":"pending", "paymentStatus":"unpaid", "createdAt":"...", "updatedAt":"..." }, "payments":[] } }`. `batchRef` is copied when the source Batch has one; a legacy Batch without a reference returns `null`, never a fabricated value. The payments array is empty in B4 and may contain only persisted attempts after B5.

The response contains the buyer's order snapshot, but omits both buyer and operator email addresses. In B4 `payments` is `[]`; no Payment documents or timeline are created. A later phase may include real persisted payment attempts. A timeline may contain only timestamps that are actually persisted; Order has no status-history field.

`404 NOT_FOUND` for absent or non-owned order (avoid resource enumeration); malformed id -> `400`. Operator/admin access should use their separate batch/admin endpoints, not this buyer route.

### 6.5 `POST /api/orders`

**Headers:** Bearer JWT; `Idempotency-Key` (client-generated UUID or 16–128 URL-safe characters, required for every new order).  
**Body:**

```json
{
  "batchId": "665000000000000000000001",
  "quantityKg": 10,
  "buyerPhone": "01712345678",
  "deliveryAddress": "12 Example Road",
  "deliveryDistrict": "Dhaka"
}
```

Do not accept `buyerName`, `buyerEmail`, `operatorEmail`, price, delivery charge, total, order/payment status, Stripe amount/currency, or availability as authoritative input. Read buyer name/email from `req.user`, which `verifyToken` reloads from MongoDB. Validate a whole quantity >= `minOrderKg`, <= currently available stock, active `open` batch, future harvest date, a 1–500 character address, canonical Bangladesh district, and 11-digit mobile number beginning 013–019. Use current database-backed role `user`.

**B4 response:** New order `201`; exact idempotent replay `200`. The response contains only the persisted pending/unpaid Order; it does not contain a Payment, Checkout URL, or payment status generated outside the Order record.

```json
{
  "success": true,
  "data": {
    "order": {
      "_id": "665000000000000000000010",
      "orderRef": "KH-ORD-2026-K4Q7P2",
      "batchId": "665000000000000000000001",
      "batchRef": "KH-B-2026-7K3M9Q",
      "batchTitle": "Himsagar Mango Harvest",
      "cropName": "Mango",
      "image": "https://cdn.example.invalid/batches/image.webp",
      "harvestDate": "2027-06-15T00:00:00.000Z",
      "farmName": "Farm group",
      "buyerName": "Buyer",
      "buyerPhone": "01712345678",
      "deliveryAddress": "12 Example Road",
      "deliveryDistrict": "Dhaka",
      "quantityKg": 10,
      "pricePerKg": 120,
      "deliveryCharge": 80,
      "totalAmount": 1280,
      "status": "pending",
      "paymentStatus": "unpaid",
      "createdAt": "2026-12-20T08:00:00.000Z",
      "updatedAt": "2026-12-20T08:00:00.000Z"
    }
  }
}
```

The prices and total are calculated from the Batch snapshot by the server. No Checkout URL or Payment response is returned in B4.

**Errors:** `400 VALIDATION_ERROR`; `401`; `403`; `404 NOT_FOUND` for a missing Batch; `409 BATCH_UNAVAILABLE`, `INSUFFICIENT_STOCK`, or `CONFLICT` for an idempotency-key/body mismatch; `503 DEPENDENCY_UNAVAILABLE`, `ORDER_REFERENCES_NOT_READY`, or `IDEMPOTENCY_INDEX_NOT_READY`. Order creation fails closed until the required unique partial index is present. No payment-eligibility gate applies because B4 does not call a payment provider.

**B4 idempotency:**

1. Validate and normalize the body and required key. Persist only SHA-256 digests of the raw key and normalized body; never persist or log the raw key.
2. Find an existing Order by authenticated buyer email and key digest. Return it when the body hash matches; return `409 CONFLICT` when it does not.
3. Create one pending/unpaid Order using trusted Batch and authenticated User snapshots. The partial unique `{buyerEmail:1,idempotencyKey:1}` index resolves concurrent duplicate submissions; on duplicate-key conflict, load and replay the winning Order or return the body-mismatch conflict.
4. Do not create a Payment, Checkout Session, Stripe side effect, or inventory reservation in this phase.

**B5 boundary:** Payment-attempt creation and Checkout are implemented only through the separate `POST /api/orders/:id/checkout-session` endpoint below; they are not performed by this B4 route.

**B4/B5 boundary (implemented):** `POST /api/orders` remains unchanged and creates only the pending/unpaid Order. B5 starts separately through `POST /api/orders/:id/checkout-session`; it does not create another Order, alter the B4 request/response contract, reserve stock, or create a refund.

**Concurrency and inventory:** Order is created from server snapshots; model pre-validation recomputes total. No client amount is trusted. B4 checks current available stock but does not reserve or decrement it, so multiple pending orders may compete for the same stock. B5 must atomically claim inventory after a verified paid webhook and handle an unavailable paid order according to the approved `refund_pending` policy. Do not reduce stock by a read-modify-save sequence.

**Schema/index dependency:** B4 stores `Order.idempotencyKey` (the SHA-256 digest, never the raw header) and `idempotencyRequestHash`; the partial unique compound index `{buyerEmail:1,idempotencyKey:1}` excludes legacy missing values. Before enabling order writes, preflight existing records for duplicate/malformed idempotency values, then run the non-destructive `npm run db:indexes` to build the declared index. Do not backfill keys for legacy orders. B5 Payment indexes are initialized separately by `npm run db:migrate:payments`; refund creation and refund idempotency are not implemented.

### 6.6 `GET /api/payments/my`

**Query:** `search` (paymentRef/orderRef/IDs), `status`, `currency`, `from`, `to`, `sort=created-desc|created-asc`, `page`, `limit` (default 9). One row per payment attempt, not one row per order. Summary cards must be calculated server-side over a documented query scope; do not sum converted `amount` as BDT.

**Response:** `{ "success":true, "data": { "items":[ { "_id":"...", "paymentRef":"KH-PAY-...", "orderId":"...", "orderRef":"KH-ORD-...", "batchId":"...", "cropName":"Mango", "orderAmountBdt":1280, "amount":128000, "currency":"bdt", "status":"succeeded", "stripePaymentStatus":"paid", "paymentMethodType":"card", "createdAt":"...", "updatedAt":"..." } ], "summary": { "grossSuccessfulPaymentsBdt":1280, "refundedBdt":0, "netCollectedBdt":1280, "refundPendingBdt":0, "duplicateCaptureRefundPendingBdt":0, "totalRefundPendingBdt":0, "duplicateCaptureExposureBdt":0, "capturedAmountsByCurrency":{"bdt":128000}, "refundedAmountsByCurrency":{}, "netCapturedAmountsByCurrency":{"bdt":128000} }, "pagination":{...} } }`.

Return only the buyer's own payment references and status; omit operator email, Stripe customer IDs, and raw webhook data. Expose processor IDs to the buyer only if explicitly approved; default response omits them. Indexes on buyerEmail/createdAt and status/createdAt apply; possible compound filter indexes depend on query measurements. Revenue summary applies over all records matching the query filters (not only the current page), counts each order once, and follows Section 4.1.

### 6.7 `GET /api/payments/status`

**Query:** required `session_id` from Stripe redirect. **Auth:** Buyer only. The handler finds the persisted Payment by Checkout Session ID, then verifies it belongs to `req.user.email`. Never retrieve/confirm payment based only on browser query input; the Stripe webhook remains the state authority.

**Response:** `{ "success":true, "data": { "order": { "_id":"...", "orderRef":"...", "status":"pending", "paymentStatus":"unpaid", "totalAmountBdt":1280 }, "payment": { "paymentRef":"...", "status":"pending", "currency":"bdt", "amount":128000, "orderAmountBdt":1280, "paymentMethodType":null }, "displayState":"processing", "checkedAt":"..." } }`.

`displayState` is a derived API enum `processing|confirmed|failed|cancelled|refund_pending|refunded`. Derive only from persisted order/payment fields. Use `404` for missing/non-owned session; `400` for absent/malformed session reference; `503` for DB outage. Polling should be bounded with manual refresh; the route must not create orders or reconcile payments itself.

### 6.8 `POST /api/orders/:id/checkout-session` (B5)

**Auth:** `verifyToken` + `verifyUser`; the buyer must own the Order. No request body or client-supplied amount, currency, email, idempotency key, or Stripe metadata is accepted.

The route accepts only an existing `pending/unpaid` Order whose current Batch is `open`, has a future harvest date, and has enough current stock at the time Checkout is initiated. It derives the amount, buyer, batch context, and Stripe metadata from persisted Order/Batch data. BDT is the only supported currency; totals must be representable in BDT minor units. Stock is not reserved or decremented here.

The route creates or reuses one initial Payment per Order, storing `paymentRef`, the Order's B4 idempotency digest, a stable server-generated Stripe idempotency key, and `checkoutCreationState` before calling Stripe. The API uses a hosted one-time `mode:"payment"` Checkout Session. It persists the Session ID, URL, and Stripe expiry before returning:

```json
{
  "success": true,
  "data": {
    "payment": {
      "_id": "...",
      "paymentRef": "KH-PAY-2027-...",
      "orderId": "...",
      "orderRef": "KH-ORD-2027-...",
      "status": "pending",
      "orderAmountBdt": 1280,
      "amount": 128000,
      "currency": "bdt",
      "checkoutUrl": "https://checkout.stripe.com/...",
      "expiresAt": "..."
    },
    "reused": false
  }
}
```

Repeated calls return the same persisted URL while the session remains active; they never create a second attempt. An uncertain Stripe result can be retried only with the same persisted idempotency key and identical parameters, within a conservative 23-hour retry window. If that window elapses without a persisted Session ID, the API returns `503 CHECKOUT_RECONCILIATION_REQUIRED`; operators must reconcile manually. An expired Session does not silently create another attempt; a new-attempt policy/endpoint requires separate approval.

The route fails closed unless a test secret beginning `sk_test_`, `STRIPE_CURRENCY=bdt`, and a configured `STRIPE_TEST_ACCOUNT_ID` matching the account returned for the API key are verified. The account must have charges enabled, BDT as its default currency, and its own Country Spec must allow BDT presentment and settlement. Live/restricted Stripe keys and non-BDT currencies are rejected. Stripe calls occur outside MongoDB transactions.

## 7. Operator API

### 7.1 Endpoint inventory

| Method / path | Access | Purpose |
|---|---|---|
| `GET /api/operator/stats` | `verifyToken` + `verifyOperator` | Overview aggregates |
| `GET /api/operator/batches` | Same | Own paginated batch list |
| `POST /api/batches` | `verifyToken` + `requireVerifiedOperator` | Create batch |
| `PATCH /api/batches/:id` | Same + owner | Edit open batch |
| `DELETE /api/batches/:id` | Operator + owner | Delete only with no confirmed orders |
| `PATCH /api/batches/:id/status` | Operator + owner | Allowed lifecycle transition |
| `GET /api/batches/:id/orders` | Operator + owner | Own batch order list + payment summaries |

### 7.2 `GET /api/operator/stats`

Response: `{ "success":true, "data": { "batchCounts":{"total":0,"open":0,"dispatched":0,"delivered":0,"cancelled":0}, "inventory":{"totalKg":0,"availableKg":0,"soldKg":0}, "orders":{"total":0,"pending":0,"confirmed":0,"dispatched":0,"delivered":0,"cancelled":0,"failed":0}, "revenue":{"grossSuccessfulPaymentsBdt":0,"refundedBdt":0,"netCollectedBdt":0,"refundPendingBdt":0,"duplicateCaptureRefundPendingBdt":0,"totalRefundPendingBdt":0,"duplicateCaptureExposureBdt":0,"capturedAmountsByCurrency":{},"refundedAmountsByCurrency":{},"netCapturedAmountsByCurrency":{},"currency":"BDT"}, "recentBatches":[], "recentOrders":[] } }`.

Every aggregate is filtered by authenticated `operatorEmail`. `soldKg` is the stock claimed after a paid webhook (`totalKg - availableKg`); it is not reserved stock or a count of only current `confirmed` statuses. Do not restore it after refund unless a separate restock policy is approved. Unpaid pending quantities are not reserved and must not reduce `availableKg`. Revenue follows Section 4.1 and excludes duplicate attempts from sales totals. No-result arrays and zero counts are valid. Relevant existing operator indexes exist on Batch and Payment email/createdAt and Order operatorEmail; a compound operator/order sort index may be needed after query plans.

### 7.3 `GET /api/operator/batches`

Query: `search`, `cropId`, `status`, `sort=created-desc|harvest-asc|price-asc|price-desc`, `page`, `limit`. Filter using authenticated operator email only. Response:

```json
{
  "success":true,
  "data":{
    "items":[{
      "_id":"...", "batchRef":"KH-B-...", "cropId":"...", "cropName":"Mango",
      "category":"Fruit", "title":"...", "description":"...", "image":"...",
      "district":"Rajshahi", "harvestDate":"...", "totalKg":500,
      "availableKg":450, "soldKg":50, "pricePerKg":120,
      "minOrderKg":5, "deliveryCharge":80, "status":"open",
      "createdAt":"...", "updatedAt":"..."
    }],
    "pagination":{"page":1,"limit":9,"total":1,"totalPages":1}
  }
}
```

Do not return operator email as an identity selector; the caller already owns these records. `soldKg` is the stock claimed after a paid webhook, equivalent to `totalKg - availableKg` under the current no-restock policy; unpaid orders do not count. Keep payment/refund exceptions explicit rather than deriving stock from the current `confirmed` order status alone.

### 7.4 `POST /api/batches`

Body contains only editable batch input:

```json
{
  "cropId": "665000000000000000000002",
  "title": "Summer Mango Harvest",
  "description": "Harvest description",
  "image": "https://cdn.example.invalid/batches/image.webp",
  "district": "Rajshahi",
  "harvestDate": "2027-06-15T00:00:00.000Z",
  "totalKg": 500,
  "pricePerKg": 120,
  "minOrderKg": 5,
  "deliveryCharge": 80
}
```

Resolve crop from DB and require `isActive:true`; derive crop name/category and `operatorName/operatorEmail/farmName` from DB-backed identity. Never accept `availableKg`, status, operator identity, public reference, or order quantities from the client. Validate required model fields, date is future, whole positive quantities, `minOrderKg <= totalKg`, positive price, nonnegative delivery, valid district and image URL from approved upload service. New batch starts `open`, `availableKg=totalKg`.

Response `201`: `{ "success":true, "data":{"batch":{...BatchSummary}} }`. Errors include `400`, `401`, `403 OPERATOR_NOT_VERIFIED`, `404` inactive/missing crop, `409 CONFLICT`, `503`.

### 7.5 `PATCH /api/batches/:id`

**Body:** partial allowlisted editable fields from create, no identity, `cropName/category`, status, availability, sold quantities, or IDs. Only `open` batch, owning verified operator. `totalKg` cannot become less than already committed/sold quantity; availability may not exceed total. If changing `cropId`, validate active crop and refresh the crop snapshots. If image changes, use approved upload URL. Require `If-Match: "<updatedAt ISO>"` (or approved version token) to avoid lost updates.

Response `{ "success":true, "data":{"batch":{...}} }`. `409 STALE_UPDATE` if current version differs; `409 CONFLICT` if non-open or total below commitments; `403` unverified/non-owner per selected policy; `404` absent; `400` invalid update.

### 7.6 `PATCH /api/batches/:id/status`

Body `{ "status":"dispatched" }` or `"delivered"` or `"cancelled"`; only the transition matrix in Section 4 is valid. Batch owner required; recommend verified operator for all status mutations (confirm this rule). Use a transaction/conditional update to avoid racing another status update. On `open -> cancelled`, orders still pending/unpaid become cancelled; confirmed/paid orders become cancelled with order/payment status `refund_pending`. Keep the captured Stripe state visible (`stripePaymentStatus` remains paid) until a real refund is confirmed; only then set local Payment status `refunded`. `dispatched -> delivered` updates eligible dispatched orders.

Response `{ "success":true, "data":{"batch":{...},"affectedOrders":12} }`. Errors: `400 INVALID_TRANSITION`, `403`, `404`, `409 STALE_UPDATE`, `503`.

### 7.7 `DELETE /api/batches/:id`

Owner operator. Delete only when batch is open and there are no confirmed orders / committed quantity. Recommended blocked deletion if any orders exist (even failed/cancelled), preserving historical references; the spec says no confirmed orders, while Stitch says open and zero sold. Confirm intended rule. Use a transaction or atomic precondition. `204` no body on delete; `404` absent; `403` wrong owner; `409 CONFLICT` with safe count if blocked.

### 7.8 `GET /api/batches/:id/orders`

Owner operator. Query `search`, `status`, `paymentStatus`, `from`, `to`, `sort=created-desc|created-asc|quantity-desc`, `page`, `limit`. `search` covers order reference/buyer name/crop snapshot. Response:

```json
{
  "success": true,
  "data": {
    "summary": {
      "totalOrders": 0, "activeOrders": 0, "excludedOrders": 0,
      "soldKg": 0, "unpaidPendingKg": 0, "availableKg": 0,
      "grossSuccessfulPaymentsBdt": 0, "refundedBdt": 0,
      "netCollectedBdt": 0, "refundPendingBdt": 0,
      "duplicateCaptureRefundPendingBdt": 0, "totalRefundPendingBdt": 0,
      "duplicateCaptureExposureBdt": 0
    },
    "items": [{
      "_id":"...", "orderRef":"KH-ORD-...", "buyerName":"Buyer",
      "buyerEmail":"buyer@example.com", "buyerPhone":"01712345678",
      "deliveryAddress":"...", "deliveryDistrict":"Dhaka",
      "quantityKg":10, "totalAmount":1280, "status":"confirmed",
      "paymentStatus":"paid", "payment":{"status":"succeeded","paymentMethodType":"card"},
      "createdAt":"..."
    }],
    "pagination":{"page":1,"limit":9,"total":0,"totalPages":0}
  }
}
```

This is sensitive buyer PII; authorize owner by matching batch `operatorEmail` to `req.user.email` before returning anything. `404` for absent batch, `403` for non-owner, `400` invalid query. Existing indexes `{batchId,status}` and `{operatorEmail}` are relevant; add `{batchId,createdAt:-1}` if needed for pagination.

## 8. Admin API

### 8.1 Endpoint inventory

| Method / path | Access | Purpose |
|---|---|---|
| `GET /api/admin/stats` | `verifyToken` + `verifyAdmin` | Dashboard KPIs, chart, activity |
| `GET /api/admin/users` | Same | User/operator directory |
| `PATCH /api/admin/users/:id/verify` | Same | Verify/unverify operator |
| `GET /api/admin/batches` | Same | All-batch admin list |
| `GET /api/admin/batches/:id` | Same | Admin read-only batch details |
| `POST /api/crops`, `PATCH /api/crops/:id`, `DELETE /api/crops/:id` | Same | Crop master CRUD |
| `GET /api/admin/payments` | Same | Transaction list and aggregate |
| `GET /api/admin/payments/:id` | Same | Transaction detail |

### 8.2 `GET /api/admin/stats`

Query `months=6|12` (default 6). Response:

```json
{
  "success":true,
  "data":{
    "users":{"total":0,"buyers":0,"operators":0,"admins":0,"pendingOperators":0},
    "batches":{"total":0,"open":0,"dispatched":0,"delivered":0,"cancelled":0},
    "orders":{"total":0,"pending":0,"confirmed":0,"dispatched":0,"delivered":0,"failed":0,"cancelled":0},
    "revenue":{"available":true,"grossSuccessfulPaymentsBdt":0,"refundedBdt":0,"netCollectedBdt":0,"refundPendingBdt":0,"duplicateCaptureRefundPendingBdt":0,"totalRefundPendingBdt":0,"duplicateCaptureExposureBdt":0,"capturedAmountsByCurrency":{},"refundedAmountsByCurrency":{},"netCapturedAmountsByCurrency":{},"currency":"BDT"},
    "ordersOverTime":[{"month":"2026-12","count":0}],
    "recentActivity":[]
  }
}
```

Revenue shape: `{ "grossSuccessfulPaymentsBdt":0, "refundedBdt":0, "netCollectedBdt":0, "refundPendingBdt":0, "duplicateCaptureRefundPendingBdt":0, "totalRefundPendingBdt":0, "duplicateCaptureExposureBdt":0, "capturedAmountsByCurrency":{}, "refundedAmountsByCurrency":{}, "netCapturedAmountsByCurrency":{} }`, with `available` indicating whether aggregation succeeded. Use Section 4.1 definitions; count one canonical successful Payment per Order for BDT sales and keep actual captures/refunds grouped by Stripe currency. `recentActivity` requires real event history; current models do not retain all transition events. Do not synthesize activity from current snapshots. Either omit until an approved audit/history model design exists, or derive a clearly-labeled recent-record feed from current `createdAt/updatedAt` with the known limitations. Revenue failures should be surfaced as unavailable (not placeholder zeros). Months is restricted to 6 or 12 and month boundaries/timezone must be agreed. Admin only.

### 8.3 `GET /api/admin/users` and `PATCH /api/admin/users/:id/verify`

List query: `search`, `role=user|operator|admin`, `verification=pending|verified|not-applicable`, `district`, `sort=created-desc|created-asc|name-asc`, `page`, `limit`. Pending/verified filters apply only to operators; buyer `isVerified:false` means “Not Applicable,” not pending. Response items expose `_id,name,email,role,phone?,district?,farmName?,isVerified,createdAt`; omit credentials/session/account internals.

Verify body `{ "isVerified": true }` (or false). Only `role==="operator"` can be verified/unverified; admin cannot promote role by this endpoint. Response `{ "success":true,"data":{"user":{"_id":"...","role":"operator","isVerified":true,"updatedAt":"..."}} }`. Invalid target/role -> `400`; absent user -> `404`; duplicate/stale action -> `409` where applicable. Existing `{role,isVerified}` index supports verification queue.

For `GET /api/admin/users`, response is `{ "success":true, "data": { "summary": { "buyers":0, "operators":0, "pendingOperators":0, "verifiedOperators":0 }, "items":[{"_id":"...","name":"...","email":"...","role":"operator","phone":"...","district":"...","farmName":"...","isVerified":false,"createdAt":"..."}], "pagination":{"page":1,"limit":9,"total":0,"totalPages":0} } }`. `summary` is computed across the whole filtered directory or the whole directory (choose and document one; recommended whole directory) and not merely the current page.

**Schema limitation:** for operators, `isVerified=false` means Pending only and `true` means Verified. Stitch's “Verification Not Approved” cannot be represented distinctly from Pending. Buyers/admin are Not Applicable by role. Approval is required to add an operator verification state enum/reason and review timestamps or to drop the rejected UI state.

### 8.4 Admin batch list/detail

`GET /api/admin/batches` query: `search`, `cropId`, `operatorId` or email (admin-only), `district`, `status`, `harvestFrom`, `harvestTo`, `sort=created-desc|harvest-asc|price-asc|price-desc`, `page`, `limit`. Response:

```json
{
  "success":true,
  "data":{
    "summary":{"total":0,"open":0,"dispatched":0,"delivered":0,"cancelled":0},
    "items":[{
      "_id":"...", "batchRef":"KH-B-...", "cropId":"...", "cropName":"Mango",
      "category":"Fruit", "title":"...", "description":"...", "image":"...",
      "district":"Rajshahi", "harvestDate":"...", "operatorName":"...",
      "farmName":"...", "operatorVerified":true, "totalKg":500,
      "availableKg":450, "soldKg":50, "pricePerKg":120,
      "minOrderKg":5, "deliveryCharge":80, "status":"open",
      "createdAt":"...", "updatedAt":"..."
    }],
    "pagination":{"page":1,"limit":9,"total":0,"totalPages":0}
  }
}
```

`GET /api/admin/batches/:id` response is `{ "success":true, "data":{"batch":<same full batch fields>, "counts":{"orders":0,"confirmedOrders":0,"succeededPayments":0,"soldKg":0}} }`. It returns complete read-only batch snapshots and aggregate counts, but not buyer PII unless explicitly approved. Validate date ranges and filter enums.

Errors: `400`, `401`, `403`, `404`, `503`. Existing Batch indexes support many filters but not every compound/sort combination; add only after explain-plan evidence. Do not add `operatorId` to Batch unless an approved migration is selected; current ownership uses email snapshots.

### 8.5 Crop CRUD

`POST /api/crops` body `{ "name":"Mango", "category":"Fruit", "image":"https://...", "season":"Summer", "description":"...", "isActive":true }` (`isActive` defaults true). `PATCH /api/crops/:id` accepts partial allowlisted `name,category,image,season,description,isActive`. `DELETE /api/crops/:id` is blocked if any Batch references `cropId`; return `409 CROP_IN_USE` with `batchCount`, and recommend deactivation instead.

Success: create `201 {success:true,data:{crop:{...}}}`, update `200` same shape, delete `204`. Validate trim/length bounds, category enum, image URL/asset policy, uniqueness; duplicate name -> `409 DUPLICATE_RESOURCE`. Crop usage must be checked transactionally or use soft deactivation; existing unique name and `{category,isActive}` indexes apply. The model requires description, though the Admin export's form does not provide it.

The serialized Crop object is exactly `{ "_id":"<ObjectId>", "name":"<string>", "category":"<CropCategory>", "image":"<URL>", "season":"<string>", "description":"<string>", "isActive":true, "createdAt":"<ISO-8601>", "updatedAt":"<ISO-8601>" }`. The `crop` object key is used for both create and update.

### 8.6 Admin transactions

`GET /api/admin/payments` query: `search` (payment/order references, Stripe IDs), `status`, `paymentMethodType`, `currency`, `from`, `to`, `sort=created-desc|created-asc|amount-desc`, `page`, `limit`. Response includes each payment attempt and safe joined order/buyer/operator/crop snapshots; only admin can see full payment processor identifiers. Summary follows Section 4.1 and distinguishes distinct-order BDT revenue from actual Stripe capture totals grouped by currency.

Response `{success:true,data:{summary:{capturedAttemptCount:0,pendingCount:0,failedCount:0,canonicalPaidOrderCount:0,grossSuccessfulPaymentsBdt:0,refundedBdt:0,netCollectedBdt:0,refundPendingBdt:0,duplicateCaptureRefundPendingBdt:0,totalRefundPendingBdt:0,duplicateCaptureExposureBdt:0,capturedAmountsByCurrency:{},refundedAmountsByCurrency:{},netCapturedAmountsByCurrency:{},currency:"BDT"},items:[...],pagination:{...}}}`. `GET /api/admin/payments/:id` includes payment attempt, order price/quantity/delivery snapshots, safe buyer/operator references, Stripe IDs, refund status, and timestamps. Captured-attempt counts and distinct-order revenue counts must remain separate.

The detail response shape is `{ "success":true, "data": { "payment": { "_id":"...", "paymentRef":"KH-PAY-...", "orderId":"...", "orderRef":"KH-ORD-...", "batchId":"...", "batchRef":"KH-B-...", "orderAmountBdt":1280, "amount":128000, "currency":"bdt", "status":"succeeded", "stripeCheckoutSessionId":"cs_test_...", "stripePaymentIntentId":"pi_...", "stripeCustomerId":"...", "stripePaymentStatus":"paid", "paymentMethodType":"card", "stripeRefundId":null, "processedAt":null, "buyerEmail":"buyer@example.com", "operatorEmail":"operator@example.com", "cropName":"Mango", "createdAt":"...", "updatedAt":"..." }, "order": { "_id":"...", "orderRef":"...", "batchTitle":"...", "quantityKg":10, "pricePerKg":120, "deliveryCharge":80, "totalAmount":1280, "status":"confirmed", "paymentStatus":"paid" }, "buyer":{"name":"Buyer","email":"buyer@example.com"}, "operator":{"name":"Operator","email":"operator@example.com"} } }`. `processedAt` is intentionally excluded unless persisted; it must not be synthesized from `updatedAt`.

**Currency UI mismatch:** Stitch includes USD as sample data, but there is no evidence an actual account can use USD, and Batch/Order are BDT. Do not promise or convert to USD. Show BDT business totals and actual configured Stripe amount/currency distinctly. Do not aggregate unrelated currencies together.

## 9. Pre-order and Payment Processing

### 9.1 Endpoint inventory

| Method / path | Auth | Purpose |
|---|---|---|
| `POST /api/orders` | Buyer | **B4:** create a pending/unpaid Order only (Section 6.5); no Payment or Checkout |
| `POST /api/orders/:id/checkout-session` | Buyer | **B5:** create/reuse one Checkout attempt (Section 6.8) |
| `GET /api/payments/my` | Buyer | **B5:** list own attempts and canonical BDT summary |
| `GET /api/payments/status?session_id=...` | Buyer | **B5:** poll persisted webhook result (Section 6.7) |
| `POST /api/payments/stripe/webhook` | Stripe signature, no Bearer | **B5:** verify and process Stripe events |

Payment-attempt and Checkout creation are separate from the B4 order-only response. B5 implements one attempt per Order; retrying an uncertain response reuses the saved Payment attempt and Stripe key.

### 9.2 Stripe webhook contract

**Request:** `POST /api/payments/stripe/webhook`; raw bytes, `Content-Type: application/json`, `Stripe-Signature` header. Mount route before global JSON parser. Verify signature using `STRIPE_WEBHOOK_SECRET` against the exact raw body. Accept only configured event types required by enabled payment methods:

- `checkout.session.completed` (fulfill only `payment_status==="paid"`);
- `checkout.session.async_payment_succeeded` and `...async_payment_failed` only if delayed methods are enabled;
- `checkout.session.expired`;
- `payment_intent.payment_failed` for reconciliation (must not override a paid/succeeded order).

**Success:** `200 { "received":true }` for both newly processed and already-processed valid events. Invalid signature -> `400 { "error":"Invalid signature" }` (webhook-specific response; do not expose signing details). Temporary internal/dependency failures -> non-2xx so Stripe retries; permanent irrelevant valid events should be acknowledged and ignored safely.

**Processing invariants:** Match stored Payment using Session ID and trusted metadata; cross-check payment/order IDs, amount, currency, and expected state. Never trust metadata alone. Atomically claim each event ID with a conditional update / `$addToSet`; use a transaction for database-only Payment, Order, and Batch state changes. The first paid attempt conditionally claims `Order.settledPaymentId` and then attempts the atomic stock claim `{_id,status:"open",availableKg:{$gte:quantityKg}}`; only that canonical attempt may decrement stock once. If stock claim fails, the Order becomes `cancelled/refund_pending`, the captured Payment remains the canonical charge with local status `refund_pending`, and refund reconciliation must be surfaced. A later successful attempt for an order with `settledPaymentId` is a duplicate capture: do not decrement stock or alter a fulfilled Order; persist the extra Payment as a refund/reconciliation exception (local status `refund_pending`, Stripe capture state retained, with a reason) and count it only in duplicate-capture exposure and captured-currency totals. Duplicate webhook delivery must not apply twice. Out-of-order failure/expiry cannot downgrade a captured or refund-pending attempt. No external Stripe call runs inside a MongoDB transaction.

`processedStripeEventIds` is protected by both an atomic per-Payment `$addToSet` guard and a unique partial multikey index. A dedicated, resumable `npm run db:migrate:payments` preflights existing records and replaces the legacy non-unique event index; it changes indexes only and never modifies documents. Do not create a sixth Stripe event collection.

### 9.3 Refund behavior

No API or model currently implements refund creation. `stripeRefundId` exists and Payment status includes `refund_pending|refunded`, but a refund is not complete until Stripe confirms it. Proposed future action (admin-only, if approved): an idempotent refund operation for a succeeded payment with a reason, amount/currency and audit trail. Persist a stable Stripe refund idempotency key for each approved refund operation, retry only with the same key, and call Stripe outside MongoDB transactions; reconcile unknown timeouts before another refund attempt. The schema currently has only one `stripeRefundId`, so partial/multiple refunds cannot be represented; support full refunds only until approved schema changes. Manual reconciliation may leave the state `refund_pending`.

### 9.4 Currency and Stripe eligibility

- Keep Batch prices, Order totals, delivery charges, admin/operator/buyer revenue figures in BDT.
- Payment `orderAmountBdt` is BDT major units; Payment `amount` is a Stripe integer in minor units of `currency`.
- B5 accepts only BDT, whose minor-unit exponent is two decimal places. Reject Order totals that cannot be represented exactly in BDT minor units; do not round them. A future multi-currency feature must use authoritative exponent metadata and a separately approved accounting/FX policy.
- Do not silently change to USD, add currency conversion, or use another currency to bypass a BDT eligibility limitation. If BDT presentment/settlement is unsupported for the verified merchant account, keep live Checkout disabled and request an owner decision.
- B5 uses only an explicitly configured `sk_test_` secret and requires `STRIPE_CURRENCY=bdt` plus `STRIPE_TEST_ACCOUNT_ID`. Before creating Checkout, the server retrieves the configured test Account and Country Spec and requires an enabled charge account, BDT account default currency, and BDT in the account-country supported payment and bank-account currencies. If verification fails or is unavailable, Checkout returns a dependency/eligibility error without creating a Payment attempt or Stripe Session. No USD fallback, FX conversion, or account-country workaround is used.
- **Live Checkout remains disabled** until merchant-country, account/payment-method eligibility, BDT presentment/settlement, and settlement-bank capability are verified and the owner approves activation. Test-mode use does not satisfy or bypass the live eligibility gate. If required BDT processing is unavailable, stop and request an owner decision.

## 10. AI Assistant

**Status:** B7 Express API implemented. Gemini credentials remain an operator configuration dependency.

### `POST /api/ai/chat`

**Auth:** `verifyToken` + `verifyAiAccess` (buyers, operators, and admins). The AI screen may be public, but sending requires login. This route is implemented; Gemini credentials remain an operator configuration dependency.

**Body:**

```json
{
  "message": "Which fruits are available for pre-order?",
  "history": [
    { "role": "user", "content": "I am looking for seasonal fruit." },
    { "role": "assistant", "content": "I can help you explore current harvests." }
  ]
}
```

Proposed limits: trimmed non-empty current message <= 2,000 characters; at most 12 prior turns, each <= 2,000 characters and valid alternating roles; total prompt bounded (e.g. 8,000 characters). Limits and per-user/IP quotas require approval/configuration. Do not accept client-supplied system prompts, Gemini model, arbitrary URLs, or trusted batch inventory.

**Response:** `{ "success":true, "data":{"reply":"...", "references":[{"type":"batch","id":"...","batchRef":"...","title":"...","href":"/batches/..."}] } }`. `references` may be empty; include only verified batch/crop records fetched by the server, not arbitrary model-generated URLs.

**Errors:** `400 VALIDATION_ERROR`; `401/403`; `429 RATE_LIMITED` with `Retry-After`; `503 AI_UNAVAILABLE` for quota/provider outage; `500` without provider diagnostics. Keep Gemini key server-side. No chat persistence collection is allowed under current five-collection rule; chat history remains client-side and is untrusted input. Add application-level abuse limits and provider timeouts; do not treat prompt instructions as authorization.

No schema/index change required for stateless chat. Add a dedicated shared rate-limit store only if operationally required and approved; do not introduce a sixth application collection.

## 11. Uploads and Human-Readable References

### 11.1 Upload API

Current `Batch.image`, `Crop.image`, and `User.image` fields are URL strings. No upload endpoint, storage provider, filesystem/object store policy, or cleanup process exists.

**Proposed:** `POST /api/uploads/images`, multipart field `file`; auth required, and role/ownership context required (verified operator for batch images, admin for crop images, authenticated self for avatar). Proposed validation: JPEG/PNG/WebP; maximum 5 MiB; verify MIME and file signature, decode dimensions, random server key/name, strip metadata where feasible, no executable formats, rate-limit, and malware scan where supported.

**Response:** `201 { "success":true, "data":{"url":"https://<approved-storage-host>/...","key":"opaque-storage-key","contentType":"image/webp","sizeBytes":123456} }`. Validate returned URLs against an allowlisted storage origin when later used in Batch/Crop/User updates. Reject `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `400 VALIDATION_ERROR`, and `503 DEPENDENCY_UNAVAILABLE`.

Storage provider, allowed image dimensions, deletion/retention, public/private ACL, avatar upload, and whether upload requires a later entity association need decisions. Do not store file bytes in Mongo or accept arbitrary external image URLs as an upload substitute.

### 11.2 Human-readable IDs

The models have only Mongo `_id`; Stitch examples such as `KH-ORD-2026-418`, `KH-B-2026-108`, and `PAY-2026-0891` are fabricated and inconsistent across screens. They are not API contracts.

Every new Batch, Order, and Payment must receive a server-generated, immutable `batchRef`, `orderRef`, or `paymentRef` before it is returned or committed. Use opaque, non-sequential references such as `KH-B-<year>-<random-base32>`, `KH-ORD-<year>-<random-base32>`, and `KH-PAY-<year>-<random-base32>` generated by a cryptographically secure RNG. Use `_id` for object relations and the public ref for display/search; never encode role, email, or other PII. Fix prefix, entropy, and length as an implementation default and retry collisions safely.

**Safe migration/backfill:** first audit existing values for duplicate/invalid refs and take the normal database backup. Create unique partial indexes that include only non-empty string refs, before enabling new writes that require refs; resolve any pre-existing collisions before index creation. Backfill legacy records in bounded batches with random references using conditional updates that only fill missing values. If an index collision occurs, generate a new ref and retry only that record. Make each batch resumable, do not overwrite existing valid refs, and verify zero missing refs/duplicates before exposing legacy records through APIs that promise refs. New-write validators must require refs even if migration-era schema permits missing values on legacy documents.

## 12. UI / API Mismatch Register

| UI/spec expectation | Actual model/backend | Contract decision needed |
|---|---|---|
| Homepage reads `GET /api/batches?limit=6` | Client already requires top-level `batches` and `total`; no server route | Keep exact list envelope and honor six-item limit |
| Search filters by title/crop, category, district; 9/page | Models/indexes exist; no query implementation | Freeze sort tokens/default, date visibility, district normalization |
| Related cards and batch photo gallery | One Batch image; no related endpoint | Single real image, no fabricated gallery; choose relation route or filtered list |
| Verified farm/operator badge | Batch contains operator email/name/farm snapshots; verification lives on User | Join current `User.isVerified`; decide response freshness when operator unverified later |
| Batch form includes image and delivery charge | `deliveryCharge` required; upload not defined | Add upload contract and require BDT delivery charge; no default hardcoded |
| Order/payment references appear in Stitch | Models have only ObjectIds | Add public references as above; do not copy mockup IDs |
| Buyer dashboard summary and order timeline | No dashboard/history aggregation route; Order has timestamps only | Define stats endpoint or documented client derivation; don't invent transition timestamps |
| Payment details include raw Stripe IDs | Payment stores IDs; privacy-sensitive | Return IDs only to owning buyer/admin; never use redirect parameters as proof |
| Operator stats include revenue/reservations | Stock changes only after paid webhook; no reservation field | Report `soldKg` as stock claimed after payment, never call it reserved; use Section 4.1 revenue definitions |
| Cancelled paid orders show Refund Pending | Order/payment fields support pending; no refund service | Keep pending until Stripe confirms; refund workflow approval needed |
| Admin stats recent activity | No audit log/history model | Omit or explicitly derived limited feed; do not invent actions |
| Admin crop form omits description | Crop.description is required | Add description field or approve a documented server default |
| User verification has Pending/Verified/Not Approved | For operators `isVerified=false` means Pending and `true` means Verified; buyers/admin are N/A by role | Add a rejected state/reason schema or remove “Not Approved” |
| Transaction UI shows BDT and USD | Order accounting is BDT; no approved non-BDT live payment contract exists | Keep BDT order totals; do not initiate non-BDT live charges or convert implicitly. Show processor currency only for actual historical/test captures |
| AI retry preserves conversation | No persistence model; five-collection constraint | Client-supplied bounded history; do not persist unless approved |
| Forgot/reset says 30-minute single-use link | Next.js BetterAuth has no reset callback/transport; expiry policy not verified | Configure `sendResetPassword` in `client/` BetterAuth, use a real email transport, and verify generic response, expiry, and one-time use |
| Profile photo, crop photo, batch photo | URL fields exist, no storage implementation | Approve provider and upload endpoint contract |
| Add-batch status forms and status badges | Enums support only lifecycle statuses | Keep UI labels derived; sold-out is computed from `availableKg===0` |

## 13. Required Model / Schema Changes

Existing model/indexes remain the starting point. Proposed deltas require review and a migration/index plan before code:

| Model | Proposed change | Reason / index |
|---|---|---|
| Batch | `batchRef: string` for new writes | Required immutable public reference; safe legacy backfill and unique partial index on non-empty strings |
| Order | `orderRef: string`, optional legacy-compatible `batchRef`, `idempotencyKey: string` (SHA-256 digest of required header), `idempotencyRequestHash: string`, `settledPaymentId?: ObjectId` | Required public ref/idempotency key for new orders; request replay/mismatch detection; one canonical successful Payment per Order. Unique partial `{buyerEmail:1,idempotencyKey:1}` and `{settledPaymentId:1}` plus safe ref indexes |
| Payment | `paymentRef`, `orderIdempotencyKeyHash`, stable `stripeCheckoutIdempotencyKey`, `checkoutCreationState`, persisted Checkout URL/expiry, capture disposition, duplicate-capture link and refund reason | **B5:** one attempt per Order; Checkout replay/reconciliation; identify canonical versus duplicate captures. Unique partial indexes for payment reference, buyer/order digest, Checkout key, Session/PaymentIntent IDs, and webhook event IDs; unique `{orderId:1}` |
| User | Optional verification state enum, reason, reviewer, reviewedAt | Needed only if “Rejected/Not Approved” is retained; `isVerified=false` for an operator means Pending only |
| Payment | Refund amount/currency and per-refund identity/status (or bounded refund records) | Required before supporting partial/multiple refunds; current single `stripeRefundId` supports full-refund-only semantics |
| Order / Payment | Status history or audit events | Needed for accurate event timeline/recent activity; no sixth collection. Embedding arrays has growth/atomicity tradeoffs; specify bounds or an approved audit design |
| Order | Reservation status/expiry fields (optional) | Needed if inventory is reserved before payment to prevent paid-but-unavailable outcome; changes current assignment flow |
| Batch | Optional operator ObjectId reference (or index email snapshots) | Current relation uses email snapshot; avoid migration unless account-email change handling requires stable identity |

**B4/B5 index migration:** legacy Orders without idempotency digests and legacy Payments without new B5 fields are not backfilled. Run `npm run db:migrate:payments` first; it preflights duplicate/malformed Payment identifiers, replaces only the legacy non-unique webhook-event index, and creates the declared Payment indexes. Then run `npm run db:indexes` to preflight and create the remaining declared indexes, including B4 references/keys. The Payment migration is resumable, index-only, and never drops collections or changes documents. Both APIs fail closed until their required unique indexes exist. The existing unique partial index on `Order.settledPaymentId` prevents one Payment settling multiple Orders.

Potential additional indexes must follow observed queries, Mongo `explain()` and migration review. Existing `initIndexes.ts` uses non-destructive `createIndexes()`; do not replace it with destructive synchronization. Ensure unique index creation is safe with existing data (preflight, resolve duplicates, then build indexes).

## 14. Frontend Integration Mapping

Current Phase 01/02 routes and direct API dependencies:

| Client route / feature | API dependency | Status |
|---|---|---|
| `/` Phase 01 harvest showcase | `GET /api/batches?limit=6` | Already called via public API client; currently no Express endpoint |
| `/about` | None | Static |
| `/login` | BetterAuth email sign-in + session/token | Existing BetterAuth route/config |
| `/register` | BetterAuth email sign-up with name/email/password/role/phone/district and operator farm name | Existing BetterAuth policy; no public admin signup |
| `/forgot-password` | BetterAuth request-password-reset | UI exists; email delivery is unconfigured; never report sent until real send contract exists |
| `/reset-password` | BetterAuth reset-password with real query token | UI exists; server email flow is not yet operable |
| `/batches` (future) | `GET /api/batches` + `GET /api/crops` facets | Proposed |
| `/batches/[id]` (future) | `GET /api/batches/:id`, related, `POST /api/orders` | Proposed |
| `/dashboard/user` | Orders/payment aggregates or `GET /api/orders/my` + `/api/payments/my` | Proposed; aggregate strategy unresolved |
| `/dashboard/user/orders` | `GET /api/orders/my`, `GET /api/orders/:id` | Proposed |
| `/dashboard/user/payments` | `GET /api/payments/my` | B5 backend available; UI remains future work |
| `/dashboard/profile` (future) | BetterAuth session/update-user; upload route for image | Profile fields supported, upload absent |
| `/dashboard/operator` | `GET /api/operator/stats` | Proposed |
| `/dashboard/operator/my-batches` | `GET /api/operator/batches`, batch mutation routes | Proposed |
| `/dashboard/operator/add-batch` | `GET /api/crops`, upload, `POST /api/batches` | Proposed; `deliveryCharge` required |
| `/dashboard/operator/my-batches/[id]` | `GET /api/batches/:id/orders` | Proposed |
| `/dashboard/admin` | `GET /api/admin/stats` | Proposed |
| `/dashboard/admin/crops` | `GET /api/crops?includeInactive=true`, crop CRUD, upload | Proposed |
| `/dashboard/admin/users` | Admin users list and verify mutation | Proposed |
| `/dashboard/admin/batches` | Admin list/detail | Proposed |
| `/dashboard/admin/transactions` | Admin payment list/detail | Proposed |
| `/payment/success`, `/cancel`, `/fail` | `GET /api/payments/status?session_id=...` | Proposed; URL state never confirms payment |
| `/ai-assistant` | `POST /api/ai/chat` when user submits | Proposed; Gemini server-side only |

Protected client calls must use existing `protectedApiRequest()` and fresh Bearer token; public catalog calls use `publicApiRequest()`. Server authorization remains mandatory even if client route guards hide pages.

## 15. Proposed Endpoint Inventory

All routes below are proposed except health and BetterAuth endpoints explicitly called out in Section 2.

| Feature | Endpoints |
|---|---|
| Public catalog | `GET /api/batches`, `GET /api/batches/:id`, `GET /api/batches/:id/related`, `GET /api/crops` |
| Buyer | `GET /api/orders/my`, `GET /api/orders/:id`, `GET /api/payments/my`, `GET /api/payments/status` |
| Pre-order | `POST /api/orders` (B4 creates pending/unpaid Order only; no Payment/Checkout) |
| Operator | `GET /api/operator/stats`, `GET /api/operator/batches`, `POST /api/batches`, `PATCH /api/batches/:id`, `DELETE /api/batches/:id`, `PATCH /api/batches/:id/status`, `GET /api/batches/:id/orders` |
| Admin | `GET /api/admin/stats`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/verify`, `GET /api/admin/batches`, `GET /api/admin/batches/:id`, `POST /api/crops`, `PATCH /api/crops/:id`, `DELETE /api/crops/:id`, `GET /api/admin/payments`, `GET /api/admin/payments/:id` |
| Payments | `POST /api/orders/:id/checkout-session`, `GET /api/payments/my`, `GET /api/payments/status`, and `POST /api/payments/stripe/webhook` are implemented in B5; B4 still creates no Payment or Checkout |
| AI | `POST /api/ai/chat` |
| Upload | `POST /api/uploads/images` |
| Auth reset | BetterAuth `POST /api/auth/request-password-reset`, `POST /api/auth/reset-password` after server-side mail/reset configuration |

## 16. Dependencies, Risks, and Implementation Order

### 16.1 Dependencies

1. Freeze response/error/pagination contract and preserve the homepage list shape.
2. Confirm BetterAuth and Express share the same MongoDB user identity and that the browser's token route returns a JWT accepted by server JWKS.
3. Pick/approve image storage and upload policies before implementing image-required crop/batch creation.
4. Agree model migrations for references and order idempotency before public order creation.
5. Keep Stripe live Checkout fail-closed until merchant-country, account/payment-method eligibility, BDT presentment/settlement, and settlement-bank capability are evidenced and owner activation is approved. A test-mode strategy does not unblock live processing.
6. Configure reset-email transport and test expiry/single-use before claiming recovery works.
7. Before B5, approve the paid-webhook stock-claim and unavailable-paid-order/refund policy; B4 does not reserve stock.

### 16.2 Recommended backend phases

| Phase | Deliverable | Exit gate |
|---|---|---|
| B0 — Contract/schema approvals | Confirm this document, pagination/errors, states, refs, idempotency, uploads, verification semantics | Required decisions recorded; no UI-specific undocumented guesses |
| B1 — Core public catalog | Crops read, public batch list/detail, filters/sort/pagination, homepage six-batch contract | `GET /api/batches?limit=6` exactly matches current client and does not expose private data |
| B2 — Auth/profile and uploads | Verify JWT/role boundaries, profile contract ownership, reset delivery, image storage | Email-reset integration proves generic response, expiry, one-time consumption; uploads validated |
| B3 — Operator/admin catalog management | Crop CRUD, operator batch CRUD/status, verification queue, admin lists/stats | Ownership, verified gating, transitions, races and index migrations tested |
| B4 — Buyer orders | Buyer list/detail + idempotent order-only creation | Buyer ownership/privacy, normalized-body idempotency, server pricing and current-stock checks pass; no Payment/Checkout or inventory reservation |
| B5 — Stripe lifecycle | Checkout, webhook raw-body signature, idempotency, status polling, buyer history | Implemented test-mode-only; live Checkout disabled. Replica-set concurrency validation requires `MONGODB_TEST_URI`; refunds remain a separate approved phase |
| B6 — Dashboards and AI | Aggregates, admin transactions, Gemini endpoint/rate limiting | Numbers reconcile to underlying models; AI references grounded in live data |
| B7 — Integration hardening | Contract tests, authorization matrix, load/query plan and failure-state validation | All client routes receive real supported data; no sample data or success-shaped fallback |

## 17. Blocking Decisions Requiring Approval

1. **Pagination and sorting:** Public batch default sort, `recommended` definition, past-harvest visibility, sort tokens, and per-endpoint page limits.
2. **Catalog visibility:** Whether sold-out and past open batches remain in public results; policy for dispatched/delivered/cancelled visibility.
3. **Oversell operations:** Accept the documented paid-webhook stock claim and resulting `refund_pending` cases for launch; any reservation redesign changes the locked assignment behavior and needs separate approval.
4. **Refunds:** Who may issue full refunds, refund reason/audit requirements, and approval before any partial/multiple-refund schema/API is added.
5. **Stripe live activation:** Owner approval only after evidence of merchant-country/account eligibility, supported BDT presentment and settlement, payment-method capabilities, and settlement-bank eligibility. Stripe remains the preferred processor; if BDT/live eligibility is unavailable, stop for a decision rather than attempting an account/currency workaround.
6. **Authentication mail:** Provider (SMTP/Resend/etc.), server-only configuration, and whether to enable registration email verification. Generic anti-enumeration and 30-minute single-use reset-token behavior are technical defaults that must be verified before the feature is called operational.
7. **Verification workflow:** Whether to add a distinct rejected state/reason/review metadata or remove “Not Approved” from the UI.
8. **Image storage:** Provider, supported formats/dimensions/size, allowed origins, cleanup, and batch/crop/avatar permissions.
9. **Human references:** Final prefix/year/entropy/length and whether refs appear in URLs; the mandatory server-generated refs, safe backfill, and unique partial index are technical defaults.
10. **Idempotency retry UX:** Whether to add a separate endpoint for a new Checkout attempt on an existing order; retries of the same order request always reuse its order/payment attempt and Stripe key.
11. **Dashboard calculations:** Definition of active order, timezone/month boundaries, and source for recent activity/timelines.
12. **Crop/UI contract:** Provide required `Crop.description` in Admin UI or approve a default; whether `operatorVerified` is exposed in public batch detail.
13. **AI:** Confirm buyer-only auth, per-user/IP quotas, message/history bounds, timeout/model selection, privacy/retention policy, and whether contextual batch references are required.
14. **Profile ownership:** BetterAuth or Express owns profile read/update; whether avatar `User.image` can be updated via the upload service.
15. **Error codes:** Approve adding stable `code`/`details` fields to Express errors while maintaining existing `{success:false,message}` compatibility for consumers.

## 18. Decisions and Blockers

| Category | Decision / status |
|---|---|
| **Approved technical defaults** | Require idempotency keys on new orders; persist request fingerprints and stable Stripe Checkout idempotency keys; use partial unique indexes and reconcile timeouts without repeating external effects inside MongoDB transactions. |
| **Approved technical defaults** | Preserve paid-webhook-only stock decrement; report `soldKg`, not reserved stock; surface oversell as refund-pending. Revenue counts one canonical successful Payment per Order, with extra captures separately visible. |
| **Approved technical defaults** | Keep BDT accounting and Stripe as preferred processor; omit operator email from buyer responses. Configure password-reset delivery in Next.js BetterAuth `client/`, with generic enumeration-resistant response and target 30-minute single-use server-issued tokens. |
| **Approved technical defaults** | For Operators, `isVerified=false` means Pending only; do not represent Rejected without an approved schema extension. New Batch/Order/Payment records require server-generated public refs; legacy refs use safe backfill and unique partial indexes. |
| **Owner approval required** | Approve Stripe live activation after evidence of merchant-country, payment-method, BDT settlement/presentment, and settlement-bank eligibility. Approve oversell exposure for launch, any distinct rejected verification state, refund permissions/partial refunds, final public-ref format, email provider, and whether a separate retry-checkout endpoint is wanted. |
| **Implementation blockers** | Live Checkout stays disabled until the Stripe eligibility gate is verified and approved. Test Checkout stays unavailable until a test account is configured and BDT eligibility checks pass. Password reset is not operational until `sendResetPassword` and a real email transport are configured in the Next.js BetterAuth server runtime and the 30-minute/single-use behavior is verified. Public order/payment creation depends on reference/idempotency indexes being safely applied. |

## 19. Approval Boundary

This document records the implemented B4/B5 contracts and the remaining proposals. B5 implements only test-mode Checkout, buyer payment history/status, and signed Stripe webhook processing in `server/`; live Stripe, refunds, AI, uploads, dashboards, and frontend changes remain out of scope and require separate approval.
