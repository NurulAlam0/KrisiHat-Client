# Phase 11 Challenge Audit

| Challenge | Existing implementation | Missing/incomplete work | Required verification |
|---|---|---|---|
| 1. Server-side search/filter/sort | `GET /api/batches` accepts escaped MongoDB search over title/crop name, category and district filters, and deterministic harvest/price sorting. `/batches` keeps these values in URL parameters and issues server queries. | No incompatible duplicate endpoint or rewrite was needed. Invalid URL values safely fall back; invalid API values return `400 INVALID_QUERY`. | Catalog unit tests and dedicated MongoDB catalog integration tests. |
| 2. JWT and role middleware | `verifyToken` validates Bearer JWTs and reloads the current database User. `verifyUser`, `verifyOperator`, `verifyAdmin`, and `requireVerifiedOperator` enforce role/verification. Buyer/operator/admin private routes scope ownership from `req.user`. | No rewrite was needed. Existing unit and route suites cover missing/invalid token and insufficient role behavior. | Unit authorization suites and real protected-route integration suites where a test database is available. |
| 3. Server-side pagination | Public batch API validates `page` and `limit`, defaults to 9, and uses MongoDB `.skip()`/`.limit()` plus `countDocuments()`. `/batches` renders Previous/Next/page numbers, reflects page in the URL, resets page on query changes and corrects out-of-range pages. | No incompatible client-side pagination rewrite was needed. | Catalog unit tests and dedicated MongoDB pagination integration tests. |
| 4. Atomic oversell prevention | Stripe webhook signature is verified, events are deduplicated, `Order.settledPaymentId` is claimed, and stock is decremented through conditional `{status:"open",harvestDate:{$gt:now},availableKg:{$gte:quantity}}` `$inc` updates inside MongoDB transactions. Stock failure produces `cancelled/refund_pending`; duplicate capture is tracked separately. | Real replica-set execution was not possible in this environment because `MONGODB_TEST_URI` is absent. The integration suite and concurrent last-stock scenario are retained but skipped. | Dedicated MongoDB replica-set integration suite: signature, duplicate, out-of-order, concurrent paid events, exact stock decrement and refund-pending loss state. |

## Phase 11 result

- Challenges 1 and 3 were verified complete; no `/batches` visual or implementation rewrite was necessary.
- Challenge 2 middleware and database-backed ownership rules were verified complete in existing tests and route wiring.
- Challenge 4 implementation was verified structurally and retained, but real concurrency execution remains blocked without `MONGODB_TEST_URI`.
- Dedicated test databases must use `MONGODB_TEST_URI` with a `_test`-suffixed database name in its URI path. Test setup must never compare or use `MONGODB_URI` as the target.
- No production migrations, production database access, collection additions, credential changes or Stripe live activation were performed.
