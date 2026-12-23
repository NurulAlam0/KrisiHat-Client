# KrishiHaat — Assignment 10 (Category 0008)
## Complete Requirement Analysis & A-to-Z Implementation Plan — Stripe Edition

> **Project:** KrishiHaat — Farm-to-Home Harvest Pre-Order Platform  
> **Assignment:** Assignment 10 · Category 0008  
> **Total marks:** 60 (Main Part: 50 · Challenge Part: 10)  


## 1. Purpose of This Document

This document converts the supplied Assignment 10 brief into a practical, implementation-ready specification and a Stripe-adapted project architecture. All non-payment requirements are preserved. The payment gateway is deliberately changed from the gateway named in the original assignment to Stripe Checkout + Stripe Webhooks. It arranges the requirements into:

- the product goal and user roles;
- the required technology stack and architecture;
- the exact five application data collections and their fields;
- business rules, workflows and status transitions;
- all public, authentication and dashboard routes;
- page-by-page frontend requirements;
- backend API and authorization responsibilities;
- Stripe Checkout, Stripe Webhooks and Gemini AI requirements;
- the four 10-mark challenge requirements;
- design, responsiveness, deployment, Git and submission checklists.

**Priority rule:** The supplied assignment brief remains the source for every requirement except the explicitly selected payment-gateway substitution. This project edition uses Stripe instead of the assignment brief's required SSLCommerz. That is a deliberate deviation and may affect payment marks; obtain instructor approval before submission. Optional ideas must not replace or weaken other mandatory requirements. Do not add a sixth application collection unless the assignment owner explicitly changes the rule.

> **Stripe account eligibility warning (checked 19 December 2026):** Bangladesh is not currently listed among Stripe's supported merchant countries. A Bangladesh-registered business therefore cannot open a standard Stripe merchant account directly. Opening an account in another supported country requires a genuine eligible legal entity and the country-specific tax, physical address, phone, identity, website and physical bank-account requirements. Do not use false addresses, borrowed identities or fabricated business details. See the official Stripe links in Section 28.
>
> **Currency warning:** Keep business prices and order totals in BDT as required by the project. Stripe presentment and settlement availability depends on the Stripe account country and payment method. BDT appears in Stripe's general currency information, but the selected account's country-specific eligibility and settlement setup must be confirmed before enabling live payments. Do not silently convert BDT to another currency or hardcode an exchange rate.

## 2. Project Overview

KrishiHaat is a full-stack, role-based platform where verified farmer groups publish upcoming harvest batches and buyers reserve a quantity in kilograms before harvest. Buyers pay online through Stripe Checkout. The Express server creates Checkout Sessions and confirms payment through verified Stripe Webhooks. Admins manage crop master data, verify operators, manage users and monitor platform activity. A useful AI feature powered by Google Gemini must be available inside the application.

### 2.1 Problem the platform addresses

Agricultural products in Bangladesh can pass through several middlemen before reaching city buyers. This can reduce the farmer's earnings and increase the buyer's price while making product origin harder to trace. KrishiHaat uses pre-orders to connect buyers directly with farmer groups so that:

- operators can understand demand before harvest;
- buyers can order directly from the source;
- buyers can see the crop, farm, district and expected harvest information;
- the platform can track orders, payments and fulfilment.

### 2.2 Main end-to-end workflow

1. A person registers as either a **User (Buyer)** or an **Operator (Farmer group)**.
2. A newly registered operator has `isVerified: false`. The operator may log in and access the operator dashboard, but cannot create batches until an Admin verifies the account.
3. Admin creates and maintains the crop master list.
4. A verified operator creates a harvest batch using an active crop.
5. A buyer browses open batches, opens a batch detail page, chooses a whole-number quantity in kg and submits a pre-order.
6. The server validates the order, calculates the amount and creates a Stripe Checkout Session.
7. Stripe sends a signed webhook event to the Express server. Only a verified successful payment event, followed by a successful atomic stock update, confirms the order and reduces the batch's available quantity.
8. The operator moves the batch through the permitted fulfilment states. Confirmed orders under that batch follow the batch status.
9. Admin and operator dashboards show statistics calculated with MongoDB aggregation pipelines.
10. Buyers or operators can use the Gemini-powered AI feature provided by the application.

## 3. Mark Distribution and Completion Scope

| Part | Marks | Required scope |
|---|---:|---|
| Main Part | 50 | Layout, all pages, authentication, role-based dashboards, batch/order workflow, payment integration, Gemini AI, loading/error states, seed data and UI quality |
| Challenge Part | 10 | Complete all four challenges: server-side search/filter/sort, token verification and role middleware, server-side pagination, and overselling prevention |
| **Total** | **60** | **All mandatory requirements must be completed** |

The assignment says to complete **all four** challenges. Do not treat any of the four as optional. The assignment's payment-gateway requirement is SSLCommerz; this project edition substitutes Stripe, so payment-gateway marks are not guaranteed unless the instructor approves the substitution.

## 4. Mandatory Technology Stack

Use the technologies named in the assignment. The assignment permits the listed UI libraries and either TypeScript or JavaScript on the server; TypeScript is appropriate when it can be implemented confidently.

| Area | Required / permitted technology |
|---|---|
| Frontend | Next.js (App Router), TypeScript or JavaScript, Hero UI / DaisyUI / shadcn/ui |
| Animation | Motion (`framer-motion`) as taught in Module 57 |
| Authentication | BetterAuth with MongoDB adapter |
| Authorization | JWT with role-based authentication and the required Express middlewares |
| Backend | Node.js, Express.js, modular feature-based architecture |
| Database | MongoDB |
| ODM | Mongoose |
| Payment | Stripe Checkout (hosted checkout) + Stripe Webhooks; use Stripe test mode for development |
| AI | Google Gemini API |
| Dashboard chart | Recharts or another chart library |
| Toasts | Sonner or react-hot-toast |

### 4.1 Architecture rules

**Frontend:** Next.js App Router. Public pages share a public layout. Dashboard pages use a separate dashboard layout.

**Backend:** Express.js using the Module 57 modular pattern. Each feature module must have its own route, controller, service and Mongoose model. At minimum, keep the following feature boundaries:

- `modules/user` or `modules/users`
- `modules/crop`
- `modules/batch`
- `modules/order`
- `modules/payment`
- `modules/ai`

The user/auth implementation must work with BetterAuth's MongoDB adapter and the same users data described below. Do not create a second, separate application users collection.

**Database:** Exactly five application collections: `users`, `crops`, `batches`, `orders`, `payments`. BetterAuth may create its own supporting session, account and verification collections; the assignment explicitly says those auto-created authentication collections are not counted in the five application collections.

### 4.2 Required repository structure — separate Client and Server folders

**This separation is mandatory for the project setup.** Keep the Next.js frontend and Express backend in two different root-level folders. Do not put the Express backend inside `client/`, and do not put the Next.js application inside `server/`.

The repository should have this structure:

```text
KrishiHaat/
│
├── client/                         # Next.js App Router frontend only
│   ├── public/                     # Static images, icons and public assets
│   ├── src/
│   │   ├── app/                    # Next.js routes, layouts and page files
│   │   │   ├── (public)/           # Home, batches, batch details, about
│   │   │   ├── (auth)/             # Login and register
│   │   │   ├── (dashboard)/        # User, Operator, Admin and profile pages
│   │   │   ├── payment/            # Success, fail and cancel result pages
│   │   │   ├── api/auth/           # BetterAuth Next.js route handler, if using Next integration
│   │   │   ├── layout.tsx
│   │   │   └── globals.css
│   │   ├── components/             # Shared UI and layout components
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   └── shared/
│   │   ├── features/               # Feature-specific frontend components
│   │   │   ├── auth/
│   │   │   ├── crops/
│   │   │   ├── batches/
│   │   │   ├── orders/
│   │   │   ├── payments/
│   │   │   ├── dashboards/
│   │   │   └── ai/
│   │   ├── hooks/
│   │   ├── lib/                    # API client, auth client and utilities
│   │   ├── providers/
│   │   ├── types/
│   │   └── styles/
│   ├── .env.local                  # Frontend-safe environment configuration only
│   ├── package.json                # Client dependencies and scripts
│   ├── next.config.ts
│   ├── tsconfig.json
│   └── .gitignore                  # Optional; root .gitignore must also protect secrets
│
├── server/                         # Express.js backend only
│   ├── src/
│   │   ├── config/                 # MongoDB, BetterAuth/JWT verification, Stripe, Gemini
│   │   ├── middlewares/             # verifyToken, verifyUser, verifyOperator, verifyAdmin
│   │   ├── modules/
│   │   │   ├── users/
│   │   │   ├── crops/
│   │   │   ├── batches/
│   │   │   ├── orders/
│   │   │   ├── payments/
│   │   │   └── ai/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env                        # Server secrets; never expose to the browser
│   ├── .env.example                # Safe placeholder variable names only
│   ├── package.json                # Server dependencies and scripts
│   └── tsconfig.json
│
├── docs/                           # Assignment requirements, architecture and notes
├── README.md                       # Main project documentation
└── .gitignore                      # Ignore both client and server secret files
```

#### Folder ownership

| Item | Must live in | What belongs there |
|---|---|---|
| Next.js pages, layouts and frontend routes | `client/` | All public pages, authentication screens, dashboards and payment result screens |
| React components, forms, hooks and UI | `client/` | Frontend presentation and interaction |
| Frontend API client | `client/` | Calls the Express API and attaches the required Bearer token to protected requests |
| BetterAuth Next.js integration/configuration | `client/` | BetterAuth handler and client integration, when using the Next.js integration |
| Express app and REST API | `server/` | API routes, controllers, services and request handling |
| Mongoose models and MongoDB business data access | `server/` | The five application collections and their feature modules |
| `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` | `server/` | Express authentication and role/verification middleware |
| Stripe integration | `server/` | Checkout Session creation, webhook signature verification, payment state updates and refund reconciliation |
| Gemini integration | `server/` | Gemini SDK calls and the private Gemini API key |
| Environment secrets | `client/.env.local` and `server/.env` | Only frontend-safe values in client; all private credentials in server |
| Main README and project documentation | Repository root / `docs/` | Setup steps for both applications, architecture and submission details |

#### Separate application rules

1. Run and install dependencies separately: run frontend commands inside `client/` and backend commands inside `server/`.
2. Keep a separate `package.json` and lockfile in each folder. Do not combine the client and server dependencies into one application package.
3. The client communicates with the server through HTTP API requests. The client must not import server source files or Mongoose models.
4. MongoDB access, Mongoose models, Stripe secret/webhook credentials and Gemini credentials stay in `server/`.
5. The Gemini API key and all payment/database/auth signing secrets must never be exposed through `NEXT_PUBLIC_*` variables or bundled into browser code.
6. Keep one Git repository at the `KrishiHaat/` root if desired, but keep the two applications physically separate. The assignment's client and server commit minimums must still be tracked separately.
7. Put a root `.gitignore` in place to ignore `client/.env.local`, `server/.env`, `node_modules/`, build output and other generated files.
8. The root `README.md` must explain how to install, configure and run both `client/` and `server/` independently.

#### Authentication integration boundary

The assignment requires BetterAuth with the MongoDB adapter and also requires the Express API to verify a Bearer JWT. If BetterAuth is integrated through Next.js, keep its route handler and auth configuration inside the Next.js application under `client/` (the route handler itself runs on the server); keep the protected Express API's token-verification/role middlewares in `server/`. Configure the token/JWT mechanism deliberately so the token issued by the authentication setup is verifiable by the Express middleware. Do not assume that a session cookie automatically satisfies the assignment's explicit `Authorization: Bearer <token>` requirement. Both sides must use the same intended MongoDB user identity/data; do not create a duplicate application users collection.

---

### 4.3 Suggested backend module structure

The following is an implementation organisation that satisfies the required modular pattern. File names may vary, but each feature must keep route, controller, service and model responsibilities separate.

```text
server/
└── src/
    ├── config/
    │   ├── database.ts
    │   ├── better-auth.ts
    │   ├── stripe.ts
    │   └── gemini.ts
    ├── middlewares/
    │   ├── verifyToken.ts
    │   ├── verifyUser.ts
    │   ├── verifyOperator.ts
    │   ├── verifyAdmin.ts
    │   ├── errorHandler.ts
    │   └── notFound.ts
    ├── modules/
    │   ├── users/
    │   │   ├── user.model.ts
    │   │   ├── user.route.ts
    │   │   ├── user.controller.ts
    │   │   └── user.service.ts
    │   ├── crops/
    │   │   ├── crop.model.ts
    │   │   ├── crop.route.ts
    │   │   ├── crop.controller.ts
    │   │   └── crop.service.ts
    │   ├── batches/
    │   │   ├── batch.model.ts
    │   │   ├── batch.route.ts
    │   │   ├── batch.controller.ts
    │   │   └── batch.service.ts
    │   ├── orders/
    │   │   ├── order.model.ts
    │   │   ├── order.route.ts
    │   │   ├── order.controller.ts
    │   │   └── order.service.ts
    │   ├── payments/
    │   │   ├── payment.model.ts
    │   │   ├── payment.route.ts
    │   │   ├── payment.controller.ts
    │   │   └── payment.service.ts
    │   └── ai/
    │       ├── ai.route.ts
    │       ├── ai.controller.ts
    │       └── ai.service.ts
    ├── app.ts
    └── server.ts
```

The AI module must call Gemini from the server. It does not need a MongoDB model unless there is a separately approved requirement to persist AI conversations; do not introduce another application collection for this assignment.

---

## 5. Roles and Permissions

There are exactly three stakeholder roles.

| Role | Main capabilities | Restrictions |
|---|---|---|
| **User (Buyer)** | Browse batches, view details, place pre-orders, pay, view own orders and payment history, update profile, use buyer-facing AI | Can access only their own orders and payments; cannot manage crops or batches |
| **Operator (Farmer group)** | Apply/register, wait for verification, create and manage own batches after verification, view buyers/orders for own batches, update batch status, cancel an eligible batch, view operator statistics, update profile, use operator-facing AI if provided | Must be verified to create or change batches; can access only own batches and their orders |
| **Admin** | Manage crops, activate/deactivate crops, verify/unverify operators, manage users, view all batches and transactions, view platform statistics and chart | Admin cannot be selected through public registration; admin access must be provisioned securely |

### 5.1 Role-based access requirements

- A logged-out visitor opening a protected dashboard route is redirected to `/login`.
- A user opening another role's dashboard route must be redirected to their own dashboard or shown a `Forbidden` page.
- A buyer sees only their own orders and payment records.
- An operator sees only their own batches and the orders belonging to those batches.
- Admin routes and APIs require the Admin role.
- The server must make authorization decisions. Hiding a button in the frontend is not sufficient security.
- Batch creation and batch changes require an operator whose `isVerified` value is `true`.

---

## 6. Database Design — Exactly Five Application Collections

Read and follow this section before implementing models or APIs.

### 6.1 Collection overview

| # | Collection | Created / updated by | Purpose |
|---:|---|---|---|
| 1 | `users` | BetterAuth registration, profile update, Admin | Account, role and profile; operator farm details and verification flag |
| 2 | `crops` | Admin | Master crop data used to create batches |
| 3 | `batches` | Verified Operator | One upcoming harvest for one crop, with price and kg capacity |
| 4 | `orders` | User (Buyer) | A buyer's pre-order quantity from one batch |
| 5 | `payments` | Stripe Checkout/Webhook flow | Every payment attempt: pending, succeeded, failed, cancelled or refund pending |

**BetterAuth note:** Use BetterAuth's MongoDB user collection as the application's `users` collection and add the required fields through BetterAuth `additionalFields`. BetterAuth can automatically create session, account and verification collections; these are not counted in the five application collections. Do not accidentally create a duplicate users collection with a different name.

### 6.2 `users`

| Field | Type | Required meaning / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated identifier |
| `name` | String | User's full name |
| `email` | String | Account email |
| `image` | String | Profile image URL; upload through ImgBB or another image host |
| `role` | String | `'user' \| 'operator' \| 'admin'`; defaults to `'user'` |
| `phone` | String | Contact number |
| `district` | String | One of Bangladesh's 64 districts |
| `address` | String | Delivery address for buyers or farm address for operators |
| `farmName` | String | Operator-only farmer group / farm name |
| `isVerified` | Boolean | Operator verification flag; false on registration, Admin can set true |
| `createdAt` | Date | Account creation time |

Registration must not allow the user to choose `admin`. The server must also reject or safely coerce any submitted role other than `user` or `operator` to `user`.

### 6.3 `crops`

| Field | Type | Required meaning / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated identifier |
| `name` | String | Unique crop name, e.g. Himsagar Mango |
| `category` | String | `Fruit`, `Vegetable`, `Rice & Grain`, `Fish`, `Honey & Dairy` or `Spice` |
| `image` | String | Crop image URL |
| `season` | String | Season label, e.g. May to July |
| `description` | String | Short crop description |
| `isActive` | Boolean | Defaults to true; inactive crops cannot be used for new batches |
| `createdAt` | Date | Creation time |

### 6.4 `batches`

| Field | Type | Required meaning / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated identifier |
| `cropId` | ObjectId | Reference to `crops` |
| `cropName` | String | Crop name copied from the crop record |
| `category` | String | Crop category copied from the crop record |
| `title` | String | Batch title, e.g. Rajshahi Himsagar Mango, early harvest |
| `description` | String | Farm, quality and packing details |
| `image` | String | Batch image URL |
| `district` | String | District where the crop is grown |
| `harvestDate` | Date | Expected harvest date; ordering closes on this date |
| `totalKg` | Number | Total kg offered |
| `availableKg` | Number | Starts equal to `totalKg`; decreases only after webhook-confirmed payment |
| `pricePerKg` | Number | Price per kg in BDT |
| `minOrderKg` | Number | Minimum whole-number order quantity |
| `deliveryCharge` | Number | Flat delivery charge per order in BDT |
| `status` | String | `open \| dispatched \| delivered \| cancelled`; defaults to `open` |
| `operatorName` | String | Operator name copied from the session/user |
| `operatorEmail` | String | Operator email copied from the session/user |
| `farmName` | String | Farm name copied from the session/user |
| `createdAt` | Date | Creation time |

**Sold Out presentation:** The assignment defines batch status values as `open`, `dispatched`, `delivered` and `cancelled`, while also requiring a `Sold Out` badge when `availableKg` is zero. Treat `Sold Out` as a computed display/availability condition (`availableKg === 0`), not as an extra persisted status value, unless the assignment owner changes the schema.

### 6.5 `orders`

| Field | Type | Required meaning / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated identifier |
| `batchId` | ObjectId | Reference to `batches` |
| `batchTitle` | String | Batch title copied at order time |
| `cropName` | String | Crop name copied at order time |
| `image` | String | Batch image copied at order time |
| `harvestDate` | Date | Harvest date copied at order time |
| `operatorEmail` | String | Operator email copied from the batch |
| `farmName` | String | Farm name copied from the batch |
| `buyerName` | String | Logged-in buyer's name |
| `buyerEmail` | String | Logged-in buyer's email |
| `buyerPhone` | String | Phone entered in the order form |
| `deliveryAddress` | String | Delivery address entered in the order form |
| `deliveryDistrict` | String | Delivery district entered in the order form |
| `quantityKg` | Number | Whole-number kg quantity ordered |
| `pricePerKg` | Number | Price copied from the batch at order time |
| `deliveryCharge` | Number | Delivery charge copied from the batch at order time |
| `totalAmount` | Number | Server-calculated: `quantityKg × pricePerKg + deliveryCharge` |
| `status` | String | `pending \| confirmed \| dispatched \| delivered \| failed \| cancelled`; defaults to `pending` |
| `paymentStatus` | String | `unpaid \| paid \| refund_pending`; defaults to `unpaid` |
| `createdAt` | Date | Order time |

The `totalAmount` must never be trusted from the browser. The server calculates it from trusted batch data and the validated quantity.

### 6.6 `payments`

| Field | Type | Required meaning / rule |
|---|---|---|
| `_id` | ObjectId | Auto-generated identifier |
| `orderId` | ObjectId | Related order |
| `batchId` | ObjectId | Related batch |
| `stripeCheckoutSessionId` | String | Stripe Checkout Session ID; unique when present |
| `stripePaymentIntentId` | String | Stripe PaymentIntent ID; unique when present and returned |
| `stripeCustomerId` | String | Stripe Customer ID when one is created or linked |
| `orderAmountBdt` | Number | Original order amount in BDT, copied from the trusted order |
| `amount` | Number | Stripe amount in the currency's smallest unit (integer minor units) |
| `currency` | String | Lowercase Stripe presentment currency configured for the eligible account; verify country-specific support |
| `status` | String | `pending \| succeeded \| failed \| cancelled \| refund_pending \| refunded` |
| `stripePaymentStatus` | String | Payment status reported by the Checkout Session / Stripe object, stored for reconciliation |
| `paymentMethodType` | String | Payment method type returned by Stripe, when available |
| `processedStripeEventIds` | Array<String> | Stripe webhook event IDs already processed for this payment attempt; used for idempotency |
| `stripeRefundId` | String | Stripe Refund ID, only when a refund is actually created |
| `buyerEmail` | String | Buyer email copied for history and analytics |
| `operatorEmail` | String | Operator email copied for history and analytics |
| `cropName` | String | Crop name copied for history and analytics |
| `createdAt` | Date | Transaction time |

### 6.7 Collection relationships

- One crop can have many batches: `batches.cropId → crops._id`.
- One operator can have many batches: `batches.operatorEmail → users.email`.
- One batch can have many orders: `orders.batchId → batches._id`.
- One buyer can have many orders: `orders.buyerEmail → users.email`.
- One order can have one or more payment attempts: `payments.orderId → orders._id`; each attempt is identified by its internal payment document and Stripe Checkout Session ID / PaymentIntent ID when available.

### 6.8 Data modelling rules to preserve

- Store the copied batch/crop/operator details on orders as specified. This preserves the details that applied when the buyer ordered.
- Store the copied transaction context on payments as specified for payment history and analytics.
- Use the same BetterAuth user collection for user records and user profile/role fields.
- Create a Mongoose model for each of the five application collections within the appropriate feature boundary, while avoiding a duplicate users collection.
- Enforce unique crop names, unique Stripe Checkout Session IDs and unique PaymentIntent IDs where present. Use sparse/partial unique indexes so multiple pending payment documents without an assigned Stripe ID do not conflict.

---

## 7. Business Rules and State Transitions

These are core acceptance rules. Implement them in backend services, not only in client-side validation.

### 7.1 Registration and operator verification

- A new account can register as `user` or `operator` only.
- A new operator starts with `isVerified: false`.
- The operator can log in and view the operator dashboard while waiting.
- Display this clear banner for an unverified operator: **“Your account is waiting for admin verification. You can create batches after you are verified.”**
- Block the Add Batch page and batch create/change APIs until the operator is verified.
- Admin can verify and unverify an operator.

### 7.2 Crop rules

- Only Admin can create, read/manage, update, activate/deactivate and delete crops.
- Crop names are unique.
- Only active crops can be selected for new batches.
- If a crop is already used by any batch, it cannot be deleted. Admin can deactivate it instead.

### 7.3 Batch creation and editing

- Only a verified operator may create a batch.
- A batch must reference an active crop.
- On creation: `status = 'open'` and `availableKg = totalKg`.
- Operator identity fields (`operatorName`, `operatorEmail`, `farmName`) must come from the authenticated session/user, not from editable client values.
- A batch may be edited only while its status is `open`.
- `totalKg` cannot be set below the quantity already sold/committed through confirmed orders.
- A batch may be deleted only if it has no confirmed orders.
- A batch can be cancelled only while `open`.

### 7.4 Buyer order rules

- Only a logged-in `user` role can place an order.
- The batch must be `open`.
- Its harvest date must not have passed.
- `availableKg` must be greater than zero and at least the requested quantity.
- Quantity must be a whole number.
- Quantity must be at least `minOrderKg` and no more than `availableKg`.
- The server calculates `totalAmount = quantityKg × pricePerKg + deliveryCharge`.
- The order is initially saved as `pending` / `unpaid`. A pending payment-attempt document is created in the existing `payments` collection before Checkout Session creation.
- `availableKg` decreases only after a signature-verified Stripe webhook confirms payment and the atomic stock reservation update succeeds.
- When `availableKg === 0`, show Sold Out and prevent another order.

### 7.5 Batch status state machine

| Current status | Allowed next status | Who can do it | Effect on confirmed orders |
|---|---|---|---|
| `open` | `dispatched` | Owner Operator | Confirmed orders become `dispatched` |
| `open` | `cancelled` | Owner Operator | Confirmed orders become `cancelled`; `paymentStatus` becomes `refund_pending` |
| `dispatched` | `delivered` | Owner Operator | Dispatched orders become `delivered` |
| `delivered` | None | — | Final state |
| `cancelled` | None | — | Final state |

No other status transition is allowed. `delivered` and `cancelled` are final states.

### 7.6 Order/payment state behaviour

| Event | Order status | Payment status | Payment record |
|---|---|---|---|
| Order and Checkout Session created | `pending` | `unpaid` | Save `pending` payment attempt with Stripe Session ID |
| Verified successful payment webhook and stock update succeeds | `confirmed` | `paid` | Update payment record to `succeeded` |
| Stripe reports payment failure | `failed` | `unpaid` | Update payment record to `failed` |
| Buyer exits Checkout or the Session expires without payment | `failed` or `cancelled` | `unpaid` | Update payment record to `cancelled` or `failed` according to the event and order policy |
| Operator cancels an open batch with confirmed orders | `cancelled` | `refund_pending` | Existing succeeded payment remains in history; refund is pending |
| Stripe confirms payment but the last stock is no longer available (Challenge 4) | `cancelled` | `refund_pending` | Keep the succeeded payment record for refund reconciliation |

The assignment specifies `refund_pending`; it does not specify a complete automated refund gateway workflow. Do not represent a refund as completed unless an actual Stripe Refund has been created and its success has been confirmed. The core implementation may retain `refund_pending` for manual reconciliation; do not silently mark it as `refunded`.

---

## 8. Frontend Layout and Route Map

### 8.1 Navbar

Every public page must share a consistent navbar.

- KrishiHaat logo and brand name, e.g. a leaf or basket icon.
- Keep logo style and size consistent across pages.
- Public navigation: Home (`/`), Harvest Batches (`/batches`), AI Assistant (only if the AI feature has its own page), About (`/about`).
- Logged-out state: Login and Register buttons.
- Logged-in state: profile image; clicking it opens a dropdown with name, role badge (`User`, `Operator`, `Admin`), role-correct Dashboard link and Logout.
- Sticky navbar.
- Highlight the active route.
- Collapse to a hamburger menu on mobile.

### 8.2 Footer

Include:

- KrishiHaat logo and short tagline;
- quick links;
- crop categories;
- contact email, phone and address;
- copyright year;
- social links.

Use the **new X logo**, not the old Twitter bird.

### 8.3 Layout types

- Public pages: `Navbar + Page Content + Footer`.
- Dashboard pages: separate dashboard layout with responsive sidebar and top bar. Do not place the public footer/navigation layout around the dashboard unless intentionally required by the visual design.

### 8.4 Complete route inventory

| Page | Route | Access |
|---|---|---|
| Home | `/` | Public |
| Harvest Batches | `/batches` | Public |
| Batch Details | `/batches/[id]` | Public; ordering requires User login |
| About / How It Works | `/about` | Public |
| Login | `/login` | Public; logged-in users go to their dashboard |
| Register | `/register` | Public; logged-in users go to their dashboard |
| Payment Success | `/payment/success` | User-facing result page |
| Payment Fail | `/payment/fail` | User-facing result page |
| Payment Cancel | `/payment/cancel` | User-facing result page |
| User Overview | `/dashboard/user` | User |
| User Orders | `/dashboard/user/orders` | User |
| User Payments | `/dashboard/user/payments` | User |
| Operator Overview | `/dashboard/operator` | Operator |
| Add Batch | `/dashboard/operator/add-batch` | Verified Operator only |
| My Batches | `/dashboard/operator/my-batches` | Operator |
| Batch Orders | `/dashboard/operator/my-batches/[id]` | Owner Operator |
| Admin Overview | `/dashboard/admin` | Admin |
| Manage Crops | `/dashboard/admin/crops` | Admin |
| Manage Users | `/dashboard/admin/users` | Admin |
| All Batches | `/dashboard/admin/batches` | Admin |
| Transactions | `/dashboard/admin/transactions` | Admin |
| Profile | `/dashboard/profile` | All logged-in roles |
| Not Found | Any unknown route | Public 404 |

Protect every dashboard route. A logged-out visitor must go to `/login`. A user who enters a different role's path must be redirected to their own dashboard or see a clear Forbidden page.

---

## 9. Authentication and Profile Requirements

### 9.1 BetterAuth configuration

- Use BetterAuth with the MongoDB adapter.
- Add these additional user fields: `role`, `phone`, `district`, `address`, `farmName`, `isVerified`.
- `role` defaults to `user`.
- `isVerified` defaults to `false`.
- Google login must be supported through BetterAuth.
- A Google-created account gets the `user` role by default.

### 9.2 Register page — `/register`

Fields:

1. Full Name
2. Email
3. Password
4. Phone
5. District — dropdown containing all 64 Bangladesh districts
6. Account Type — `User (Buyer)` or `Operator (Farmer group)`
7. Farm / Group Name — visible and required only when Operator is selected

Validation and behaviour:

- Admin must not appear as an account type.
- The server must also prevent privilege escalation: if the incoming role is not `user` or `operator`, save it as `user`.
- Password must contain at least 6 characters, one uppercase letter and one lowercase letter.
- Display field-level validation errors under fields.
- On success, show a success toast and redirect to the role's dashboard.
- On failure (for example, existing email), show an error toast.
- A registered operator is unverified by default.

### 9.3 Login page — `/login`

- Email and password login.
- Validate the form and show an error toast for invalid credentials.
- Google login using BetterAuth.
- After login, return the person to the originally requested page when applicable; otherwise redirect to the correct role dashboard.
- If the person is already logged in and visits `/login` or `/register`, redirect to their own dashboard.

### 9.4 Token requirements for protected APIs

Challenge 2 requires a JWT to be obtained by the client after login and sent on every protected API request as:

```http
Authorization: Bearer <token>
```

The Express server must verify the token and use the authenticated identity to determine access. Ensure the BetterAuth/JWT setup actually provides the token expected by this middleware flow; do not assume a browser session cookie alone satisfies the challenge's explicit Bearer-token requirement.

### 9.5 Profile page — `/dashboard/profile`

All logged-in roles can view/update their profile.

- Editable: Name, Photo, Phone, District, Address.
- Operator-only editable field: Farm Name.
- Read-only: Email and Role.
- After saving, the updated name and photo must immediately appear in the navbar and dashboard top bar without requiring logout.

---

## 10. Home Page Requirements

Route: `/`

### 10.1 Hero / banner

- Headline about buying the harvest directly from the farm. Example: “Pre-order This Season's Harvest, Straight From the Farmer”.
- Short supporting subtitle.
- Primary action: **Browse Harvests** → `/batches`.
- Secondary action: **Sell Your Harvest** → `/register`.
- Use Motion (`framer-motion`) for an appropriate entrance or reveal animation.

### 10.2 Latest open harvest batches

- Display the **6 latest** batches where `status === 'open'` and `availableKg > 0`.
- Reuse the same batch card design as `/batches`.
- Cards must have equal height and width.
- Each card includes: image, title, crop name, district, harvest date, price/kg, available kg, farm name and View Details button.
- Use Motion animation on batch cards (entrance, scroll reveal or hover).

### 10.3 How KrishiHaat Works

Show four clear steps:

1. Choose a Harvest
2. Pre-order in kg
3. Pay Securely
4. Get It Delivered After Harvest

### 10.4 One additional theme-related section

Add at least one professionally designed section. The assignment allows examples such as:

- Crops in Season;
- Top Districts;
- Why Buy From Farmers / trust points;
- Buyer Testimonials.

This extra section may use static data, but it must fit the KrishiHaat theme and look professional.

---

## 11. Harvest Batches and Batch Details

### 11.1 Harvest Batches — `/batches`

Main requirements:

- Show batches with `status === 'open'`.
- Responsive grid: 3 cards per row on desktop, 2 on tablet, 1 on mobile.
- Use the same card design as the Home page.
- A batch with `availableKg === 0` shows a **Sold Out** badge and its order action is disabled.
- Show a friendly empty state when no results match.

The assignment's Challenge 1 and Challenge 3 add server-side search/filter/sort and pagination; implement those on this page rather than only filtering the already-loaded client array.

### 11.2 Batch Details — `/batches/[id]`

Show:

- large batch image;
- title;
- crop name and category;
- description;
- growing district;
- harvest date;
- price per kg;
- minimum order quantity;
- delivery charge;
- available kg out of total kg (a progress bar is suggested);
- operator summary: farm name, operator name and district.

If the ID does not exist, show the Not Found page.

### 11.3 Pre-order action and access behaviour

- Show a **Pre-order Now** action when ordering is possible.
- Logged-out visitor: redirect to `/login`, then return to the batch page after login.
- Operator or Admin: hide/disable the action and explain: **“Only buyers can place orders.”**
- Sold-out, non-open or past-harvest-date batch: disable the action and show the reason.

### 11.4 Pre-order form

Fields:

- Name — read-only, from authenticated user
- Email — read-only, from authenticated user
- Phone
- Delivery District
- Delivery Address
- Quantity (kg)

While the buyer changes quantity, show a live summary:

```text
Quantity (kg) × Price per kg + Delivery charge = Total amount
```

Client validation and server validation are both required:

- quantity is a whole number;
- quantity is at least `minOrderKg`;
- quantity does not exceed currently available kg;
- the batch is open and has not passed its harvest date.

On submission, the server recalculates the amount, creates a pending/unpaid order and pending payment-attempt record, then creates a Stripe Checkout Session and returns its hosted URL.

---

## 12. Dashboard Layout and Dashboard Pages

### 12.1 Shared dashboard layout

Build one responsive dashboard shell with:

- collapsible sidebar;
- top bar with user's photo, name and role;
- link back to Home;
- menu items that change according to the authenticated role;
- responsive behaviour for mobile and tablet;
- consistent status badge colours across all dashboards.

Operator and Admin overview statistics must use MongoDB aggregation pipelines (`$match`, `$group`, `$sum`) as taught in Module 60. Do not calculate the dashboard's main totals by downloading all documents and summing in the browser.

### 12.2 User dashboard

#### Overview — `/dashboard/user`

Show four statistics:

- Total Orders
- Active Orders (`confirmed` + `dispatched`)
- Total Kg Purchased
- Total Spent (BDT)

#### My Orders — `/dashboard/user/orders`

- Show only the logged-in buyer's orders.
- Desktop: table; mobile: responsive cards are acceptable.
- Include image, batch title, farm name, kg, total amount, harvest date, order status badge and payment badge.
- Payment badge values: Unpaid / Paid / Refund Pending.
- Order statuses must have consistent, distinguishable colours.
- Status filter: All / Confirmed / Dispatched / Delivered / Cancelled / Failed.

#### Payment History — `/dashboard/user/payments`

Show the logged-in user's payment records:

- batch/crop;
- amount;
- Stripe payment reference;
- payment method;
- status (`pending` / `succeeded` / `failed` / `cancelled` / `refund_pending` / `refunded`);
- date.

### 12.3 Operator dashboard

#### Overview — `/dashboard/operator`

- Show the verification banner when `isVerified === false`.
- Stats must be built with MongoDB aggregation:
  - Total Batches;
  - Open Batches;
  - Total Kg Sold;
  - Total Revenue (BDT), calculated from succeeded Stripe payments for that operator's batches.

#### Add Batch — `/dashboard/operator/add-batch`

Available only to verified operators.

Validated fields:

- Crop — dropdown containing active crops only;
- Title;
- Description;
- Image;
- District;
- Harvest Date — must be a future date;
- Total Kg;
- Price per Kg;
- Minimum Order (kg);
- Delivery Charge.

All numeric fields must be positive. Operator name, email and farm name must come from the session and be read-only. On successful creation, save the batch with `status: 'open'` and `availableKg: totalKg`, then show a success toast.

#### My Batches — `/dashboard/operator/my-batches`

Show only the current operator's batches. Include:

- image;
- title;
- crop;
- harvest date;
- sold / total kg;
- price per kg;
- status badge.

Actions and constraints:

- Edit only while `open`; open a pre-filled form.
- Do not allow `totalKg` to be lower than kg already sold.
- Delete only if there are no confirmed orders; require a confirmation modal.
- Mark Dispatched only while `open`.
- Mark Delivered only while `dispatched`.
- Cancel Batch only while `open`; show a confirmation modal warning that paid orders become Refund Pending.
- View Orders opens the order list for that batch.

#### Batch Orders — `/dashboard/operator/my-batches/[id]`

Show buyers for one batch, restricted to the batch owner:

- buyer name;
- phone;
- delivery district and address;
- kg;
- amount;
- order status;
- payment status.

Top summary:

- total orders;
- total kg sold;
- kg left;
- revenue for this batch.

### 12.4 Admin dashboard

#### Overview Analytics — `/dashboard/admin`

Stats cards, built with aggregation:

- Total Users;
- Total Operators, including how many are waiting for verification;
- Total Batches;
- Total Revenue (BDT).

Also show **one chart** based on aggregation data. Examples:

- revenue by crop category; or
- orders per month.

Recharts or another chart library may be used.

#### Manage Crops — `/dashboard/admin/crops`

- Table: image, name, category, season, Active/Inactive status.
- Add and Edit crop using a modal or page.
- Activate / Deactivate crops.
- Delete only when no batch uses the crop; otherwise show an error toast.

#### Manage Users — `/dashboard/admin/users`

- Table: photo, name, email, role, district, joined date and operator verification status.
- Filter by role.
- Verify / Unverify an operator.

#### All Batches — `/dashboard/admin/batches`

Read-only table of all batches with:

- operator;
- crop;
- harvest date;
- sold / total kg;
- status.

Include a status filter.

#### Transactions — `/dashboard/admin/transactions`

- Show all records from `payments`.
- Columns: Stripe payment reference, buyer, operator, crop, amount, currency, payment method, status and date.
- Include status filter.
- Show total succeeded-payment revenue above the table.

---

## 13. Stripe Checkout and Webhook Payment Integration

KrishiHaat uses **Stripe Checkout in one-time payment mode**. The buyer pays the full order amount when placing a pre-order. Stripe Checkout is hosted by Stripe; the Express server creates the Checkout Session and the client redirects the buyer to the returned session URL.

> **Account eligibility gate:** Stripe does not currently list Bangladesh as a supported standard merchant country. Do not assume that a Bangladesh-registered business can activate live payments. Before production activation, verify that the project owner has a legitimate Stripe account in a supported country and satisfies Stripe's current legal-entity, tax, physical-location, phone, identity, website and physical-bank-account requirements. Do not fake residency or use another person's account. The development integration can be built and tested using eligible Stripe test credentials, but live payments remain blocked until the account is legitimately eligible.
>
> **Currency gate:** The platform's product, batch and order prices remain denominated in BDT. Stripe API amounts must be sent as integer values in the smallest unit of the configured presentment currency. Configure the currency explicitly (for example, `STRIPE_CURRENCY=bdt` only if the selected Stripe account and payment methods support it). Confirm both presentment and settlement capability for the specific account country. If BDT is unavailable for that account, do not silently switch to USD or invent an exchange rate; define and document an approved currency-conversion policy, persist the BDT order snapshot and the converted Stripe amount/currency separately, and display both values transparently.

### 13.1 Required payment sequence

1. Buyer submits the pre-order form.
2. Client calls a protected Express API, for example `POST /api/orders`.
3. Server authenticates the buyer and validates the batch, harvest date, quantity, minimum order and available stock.
4. Server calculates the authoritative order total from trusted database values. The browser never chooses the amount or currency.
5. Server creates the order as `pending` / `unpaid`.
6. Server creates a `pending` payment-attempt document in the existing `payments` collection, linked to the order and batch. No sixth application collection is allowed.
7. Server creates a Stripe Checkout Session with `mode: 'payment'`, trusted line-item amount, configured lowercase currency, buyer email and metadata containing opaque internal `orderId` and `paymentId` references. Do not put secrets or sensitive personal data in Stripe metadata.
8. Use a deterministic Stripe idempotency key for the payment attempt (for example, derived from the internal payment-attempt ID) so an API retry does not create duplicate Checkout Sessions.
9. Server stores the returned `stripeCheckoutSessionId` and returns the hosted Checkout URL to the client.
10. Client redirects the buyer to the Stripe-hosted Checkout URL.
11. Stripe redirects the browser to the configured client `success_url` or `cancel_url`. The success URL may include Stripe's `{CHECKOUT_SESSION_ID}` placeholder for status lookup, but the redirect itself is not proof of payment.
12. Stripe sends signed webhook events to the Express server's deployed webhook endpoint, for example `POST /api/payments/stripe/webhook`.
13. Express verifies the `Stripe-Signature` header against the exact raw request body using Stripe's webhook signing secret. Reject invalid signatures.
14. For a paid one-time Checkout Session, process `checkout.session.completed` only when the Session reports `payment_status === 'paid'`. If delayed payment methods are enabled, also handle `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`. Handle `checkout.session.expired` as an expired/failed attempt.
15. Match the event to the stored payment attempt using the Checkout Session ID and trusted metadata. Check the order ID, payment ID, amount, currency and expected payment state against the database before changing anything.
16. Process each Stripe event idempotently. Stripe can retry webhook delivery; the same event must never confirm the order twice or deduct stock twice. Store processed event IDs in the related payment document or use an equivalent idempotency mechanism within the existing five collections. Do not create a `stripe_events` application collection.
17. Within a MongoDB transaction where supported (Atlas/replica-set deployment), update the payment, order and batch consistently. The stock deduction itself must remain a single atomic conditional `$inc` update.
18. If stock update succeeds:
    - order becomes `confirmed` / `paid`;
    - payment status becomes `succeeded`;
    - store Stripe Checkout Session ID and PaymentIntent ID when present;
    - batch `availableKg` decreases by `quantityKg` exactly once.
19. If Stripe confirms the payment but the atomic stock update fails:
    - do not confirm the order;
    - mark the order `cancelled` and `paymentStatus: 'refund_pending'`;
    - preserve the succeeded Stripe payment record and identifiers;
    - start the documented refund/reconciliation workflow. Do not claim a refund is completed until Stripe confirms it.
20. For failed, expired or cancelled Checkout attempts, update the payment attempt and order to the appropriate failed/cancelled state without deducting stock.
21. The frontend result page fetches the authoritative order/payment status from the Express API. It must support a temporary “Payment processing” state when the browser returns before the webhook has been processed.

### 13.2 Stripe webhook events to handle

| Stripe event | Required handling |
|---|---|
| `checkout.session.completed` | Verify Session belongs to the stored payment attempt. Fulfil only when `payment_status === 'paid'`. |
| `checkout.session.async_payment_succeeded` | Fulfil a delayed payment only after Stripe reports success; apply the same idempotency and stock checks. |
| `checkout.session.async_payment_failed` | Mark the attempt/order failed when it is still eligible for that transition. |
| `checkout.session.expired` | Mark an unpaid attempt expired/cancelled; do not change stock. |
| `payment_intent.payment_failed` | Record failure details for reconciliation; never override an already succeeded/paid order with a stale failure event. |

Only subscribe to event types required by the payment methods actually enabled in Stripe Checkout. Handle duplicate and out-of-order delivery safely.

### 13.3 Payment result pages

**`/payment/success`**

- Show order details: batch, kg, BDT order total, Stripe payment amount/currency where different, payment reference and status.
- The page must query the Express API for the stored payment/order status; do not trust query-string values as payment proof.
- Provide a button to My Orders.
- If the webhook is still processing, show a clear pending/processing state and allow safe status refresh.
- If payment succeeded but Challenge 4 finds the batch has sold out, show **“Sold out, refund pending”**. Do not falsely show the order as confirmed.

**`/payment/fail` and `/payment/cancel`**

- Explain clearly that payment was not completed, based on the server-side payment state.
- Provide a button back to the batch or My Orders.
- Do not claim “nothing was charged” unless the authoritative Stripe/payment state supports that message.

### 13.4 Payment security rules

- Never trust the amount, currency, order owner, batch quantity or payment status sent by the client.
- Create Checkout Sessions only on the Express server using trusted order data.
- Keep `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` exclusively in `server/.env` and production server secrets.
- Never expose Stripe secret keys or webhook signing secrets through `NEXT_PUBLIC_*` variables, source control, logs or client bundles.
- Verify webhook signatures with the exact raw request body. Register the raw-body webhook route before global `express.json()` parsing, or configure an equivalent route-specific raw-body parser.
- Check Checkout Session ID, PaymentIntent ID where present, internal metadata, amount, currency and payment status against stored records.
- Treat webhook events—not browser redirects—as the payment confirmation source of truth.
- Use idempotency keys for Checkout Session creation and persist webhook event-processing state to prevent duplicate fulfilment.
- Use Stripe test mode and test keys during development. Use Stripe CLI or Dashboard webhook forwarding/testing to exercise local webhook handlers.
- Use the deployed Express webhook endpoint in Stripe Dashboard for production. `success_url` and `cancel_url` are client result-page URLs; they are not server-side payment callbacks.
- Do not implement or display a completed refund unless a real Stripe Refund has been created and its success confirmed. The required `refund_pending` state may remain pending for manual reconciliation.
- Before enabling live mode, verify eligible merchant-country onboarding, presentment currency, settlement currency, payment-method availability and applicable legal requirements.

### 13.5 Currency and amount handling

- Keep the original product price, delivery charge and order total in BDT for the business domain and reporting.
- Stripe expects integer minor units for API amounts. Convert using the exponent of the selected Stripe currency; do not assume every currency has two decimal places.
- Store both the original BDT order amount and Stripe's charge amount/currency in the payment record whenever conversion is required.
- If charging in BDT, confirm BDT is enabled for the actual Stripe account country and selected payment methods before implementation sign-off.
- If charging in another currency, use an explicit server-side FX rate source and persist the rate, timestamp, source and rounded converted amount for the payment attempt. Do not recompute the exchange rate during webhook processing.

---

## 14. Gemini AI Feature — Mandatory

At least **one useful AI feature** must be implemented with the Google Gemini API.

### 14.1 Mandatory technical requirements

- Gemini API key is used only on the Express server and stored in server `.env`.
- The browser calls the project's own API, for example `POST /api/ai/...`; the browser must never call Gemini directly.
- Keep the code inside the separate `modules/ai` feature module.
- Supply a clear system instruction that makes Gemini act as a KrishiHaat-focused assistant and keeps it on topic.
- Where relevant, pass real platform data (such as open batches or crop list) into the prompt so responses are grounded in KrishiHaat data.
- Show a loading state while Gemini is processing.
- Show a friendly error message if the request fails or the free-tier quota/rate limit is reached.
- Make the feature reachable from the navbar or the appropriate dashboard.
- Explain the AI feature in `README.md`.

### 14.2 Select at least one feature

Choose one of the following or create another useful KrishiHaat-specific feature:

| AI idea | Intended user | Function |
|---|---|---|
| Harvest Assistant chatbot | Buyer | Answers requests such as “I need 10 kg of good mango in Dhaka this month” and recommends open batches from the database |
| AI batch description writer | Operator | Creates an attractive description from crop, district and quality keywords on Add Batch page |
| Storage and recipe tips | Buyer | Gives storage tips and simple recipes for a selected crop on the batch detail page |
| AI price suggestion | Operator | Suggests a fair price/kg using crop, season and current open batches |

**Practical recommendation:** Whichever feature is selected, make it genuinely useful and connect it to actual crop/batch data where relevant. A generic chatbot with no KrishiHaat context does not meet the spirit of the requirement as well as a platform-aware assistant.

---

## 15. Additional Mandatory Quality Requirements

These are part of the main assignment, not optional extras.

### 15.1 Loading states

- Implement a custom loading state or skeleton, such as `loading.tsx` or a spinner.
- Show loading feedback while data loads on public pages and dashboard routes.

### 15.2 404 / Not Found

- Create a custom `not-found.tsx` page.
- Include a farm-themed illustration.
- Include a **Back to Home** button.
- Use it when a batch does not exist and for unknown routes.

### 15.3 Toast notifications

Use a toast library such as Sonner or react-hot-toast for:

- register;
- login;
- logout;
- all create/update/delete operations;
- status changes;
- payment outcomes;
- errors.

**Do not use browser `alert()` dialogs.**

### 15.4 Empty states and confirmation dialogs

- Provide friendly empty states when lists have no data or filters return no results.
- Show a confirmation modal before deleting or cancelling anything.
- The cancellation confirmation for a batch must warn that paid orders become Refund Pending.

### 15.5 Production seed data

The live site must look complete. Seed at least:

- 8 crops;
- 2 verified operators;
- 10 or more batches;
- a mixture of batch states, including some sold out, some dispatched and some delivered;
- a few paid orders.

Provide usable admin credentials in the README. Do not expose real production secrets in the README or source control.

---

## 16. UI and Visual Design Requirements

The design should encourage recruiters and must not look like a generic or copied template. The assignment explicitly warns that a project too similar to module projects, conceptual examples or previous assignments may receive zero marks and may affect reward eligibility.

### 16.1 Design direction

- Create an original KrishiHaat visual identity based on farm-to-home agriculture.
- Use inspiration sites only for ideas; do not copy their layout or design.
- Use balanced colour contrast that is pleasant to view.
- Maintain clean alignment, whitespace and readable content.
- Avoid an unpolished or “gobindo design” appearance.

### 16.2 Reference sites (inspiration only)

- Chaldal: https://chaldal.com/
- Khaas Food: https://www.khaasfood.com/
- Local Harvest: https://www.localharvest.org/
- ThemeForest organic farm templates: https://themeforest.net/search/organic%20farm

Do not clone these sites. The finished interface must be recognisably its own design.

### 16.3 Consistency checklist

1. Use the same main heading font, size and colour style across sections.
2. Keep paragraph spacing balanced and text readable.
3. Keep image sizes and spacing uniform.
4. Reuse the same button style used on the Home page.
5. Maintain consistent spacing and alignment.
6. Keep navbar logo/heading style and size consistent with Home.
7. Use grid layouts with equal image sizes.
8. Keep cards equal in height and width, especially batch cards.
9. Use the new X logo instead of the old Twitter bird.
10. Support mobile, tablet and desktop.

### 16.4 Dashboard UI checklist

- Responsive on mobile and tablet.
- Consistent theme and visual language.
- Full-width dashboard content.
- Stats cards.
- One chart on Admin overview.
- User profile section.
- Consistent status badge colours across all dashboards.

### 16.5 Responsive targets to verify

At minimum, inspect:

- mobile: approximately 375–390 px;
- tablet: approximately 768 px;
- desktop: approximately 1280–1440 px.

Check navigation, forms, batch cards, tables/cards, sidebars, dialogs and chart overflow at each size.

---

## 17. Challenge Part — All Four Challenges Required (10 Marks)

### Challenge 1 — Server-Side Search, Filter and Sort

**Page:** `/batches`

Required controls:

- search by batch title or crop name;
- crop category filter;
- district filter;
- sort options:
  - Price: Low to High;
  - Price: High to Low;
  - Harvest Date: Soonest.

Implementation requirements:

1. Keep search/filter/sort values in URL search parameters using `useSearchParams` and `router.push`.
2. Call the API with the URL values, for example:

```http
GET /api/batches?search=mango&category=Fruit&district=Rajshahi&sort=price-asc
```

3. Build the database query in the batch service.
4. Filtering and sorting must happen on the server with MongoDB. Do not use only client-side `.filter()` on all loaded batches.
5. Reloading the page must preserve the selected filters and results.
6. When any search, filter or sort value changes, reset pagination to page 1.

### Challenge 2 — Token Verification and Role-Based Middlewares

Create these Express middlewares:

- `verifyToken`;
- `verifyUser`;
- `verifyOperator`;
- `verifyAdmin`.

Required responses:

- missing or invalid token → **401 Unauthorized**;
- valid token but wrong role → **403 Forbidden**;
- creating or changing a batch also requires a verified operator (`isVerified === true`).

Implementation flow:

1. Client obtains the JWT after login.
2. Client sends `Authorization: Bearer <token>` with every protected request.
3. `verifyToken` verifies the JWT and places the authenticated user's email on `req.user`.
4. Role middlewares find the user by `req.user.email` and check the correct role.
5. Batch create/update operations also check `isVerified`.
6. Always filter private data using `req.user.email` from the verified token. Never trust an email supplied in a URL, query parameter or request body.

#### Required middleware mapping

| API | Required access middleware |
|---|---|
| `POST /api/orders` | `verifyToken`, `verifyUser` |
| `GET /api/orders/my` | `verifyToken`, `verifyUser` |
| `GET /api/payments/my` | `verifyToken`, `verifyUser` |
| `POST /api/ai/...` for buyer features | `verifyToken`, `verifyUser` |
| `POST /api/batches` | `verifyToken`, `verifyOperator` and verified-operator check |
| `PATCH /api/batches/:id` | `verifyToken`, `verifyOperator` and verified-operator check |
| `DELETE /api/batches/:id` | `verifyToken`, `verifyOperator` and owner check |
| `PATCH /api/batches/:id/status` | `verifyToken`, `verifyOperator` and owner check |
| `GET /api/batches/:id/orders` | `verifyToken`, `verifyOperator` and owner check |
| `GET /api/operator/stats` | `verifyToken`, `verifyOperator` |
| `POST/PATCH/DELETE /api/crops` | `verifyToken`, `verifyAdmin` |
| `GET /api/admin/users` | `verifyToken`, `verifyAdmin` |
| `PATCH /api/admin/users/:id/verify` | `verifyToken`, `verifyAdmin` |
| `GET /api/admin/batches` | `verifyToken`, `verifyAdmin` |
| `GET /api/admin/payments` | `verifyToken`, `verifyAdmin` |
| `GET /api/admin/stats` | `verifyToken`, `verifyAdmin` |
| `GET /api/batches` | Public |
| `GET /api/batches/:id` | Public |
| `GET /api/crops` | Public |

The exact route naming may vary if the same functionality and required protection are preserved.

### Challenge 3 — Server-Side Pagination

**Page:** `/batches`

Requirements:

- 9 batches per page;
- Previous / Next buttons;
- page numbers;
- backend reads `page` and `limit` from the query;
- backend returns the current page and total count;
- pagination remains correct when search, filter or sort changes; reset to page 1 after those changes.

The assignment provides this implementation pattern:

```js
const page = Math.max(1, Number(req.query.page) || 1);
const limit = Number(req.query.limit) || 9;

const [batches, total] = await Promise.all([
  Batch.find(query)
    .sort(sortBy)
    .skip((page - 1) * limit)
    .limit(limit),
  Batch.countDocuments(query),
]);

res.send({
  batches,
  total,
  page,
  totalPages: Math.ceil(total / limit),
});
```

Use the same MongoDB filter/query for both the page data and total count. The combined search/filter/sort/pagination query must execute on the server.

### Challenge 4 — Prevent Batch Overselling

**Risk:** Two buyers may pay for the final available kg at nearly the same time. The stock must never become negative.

After a signature-verified Stripe webhook confirms that the Checkout Session is paid, reduce available stock using one atomic conditional update. Follow this pattern:

```js
const updated = await Batch.findOneAndUpdate(
  {
    _id: order.batchId,
    status: 'open',
    availableKg: { $gte: order.quantityKg },
  },
  {
    $inc: { availableKg: -order.quantityKg },
  },
  { new: true }
);
```

Then:

- If `updated` is not null, stock was available and the order can be confirmed/paid.
- If `updated` is null, stock is no longer available (or the batch is no longer open). Do not confirm the order as a normal successful order.
- Mark the order `cancelled` and `paymentStatus: 'refund_pending'`.
- Keep the `succeeded` Stripe payment record and its Checkout Session / PaymentIntent identifiers so the payment can be reconciled and refunded.
- Redirect to the success result page with a clear **“sold out, refund pending”** message.
- Never read `availableKg`, subtract in JavaScript and save it back. That approach can oversell under concurrent requests.

---

## 18. Security and Environment Configuration

### 18.1 Frontend environment

- Store frontend configuration keys in `.env.local`.
- Do not hardcode private configuration values in source code.
- Only expose values that are explicitly safe for browser use. Server secrets must not be prefixed/exposed as public frontend variables.

### 18.2 Server environment

Store the following server credentials/configuration in `.env`:

- MongoDB connection string;
- BetterAuth secret and required auth configuration;
- JWT signing/verification secret or key configuration;
- Stripe secret API key (`STRIPE_SECRET_KEY`);
- Stripe webhook signing secret (`STRIPE_WEBHOOK_SECRET`);
- Stripe presentment currency (`STRIPE_CURRENCY`) and, only if needed, the approved FX configuration;
- Google Gemini API key;
- frontend origin / CORS allowed origin;
- deployed server/client URLs and callback URL configuration.

The Gemini API key must remain server-side only.

### 18.3 Repository hygiene

- Commit `.env.example` files containing variable names and safe placeholders only.
- Never commit `.env`, `.env.local` or actual credentials.
- Ensure production secrets are configured in the deployment platform's environment settings.
- Verify that BetterAuth trusted origins and Express CORS allow the deployed frontend domain.

---

## 19. Deployment Requirements

Deployment failure can result in zero marks and loss of reward eligibility, so production verification is mandatory.

### 19.1 Production API and frontend

- Server must work correctly in production.
- No CORS errors.
- No unexpected 404 errors.
- No 504 gateway timeout errors.
- Live frontend URL must open without an initial error.
- Reloading any route must work; direct navigation to nested routes must not fail.
- Reloading a private route must not log out or redirect an already authenticated user to Login.

### 19.2 Authentication production settings

- Add the deployed frontend domain to BetterAuth trusted origins.
- Add the deployed frontend domain to Express CORS allowed origins.
- Confirm the production session/token persists as intended after refresh.

### 19.3 Stripe production webhook and redirect settings

- Configure the deployed Express webhook endpoint (for example, `POST /api/payments/stripe/webhook`) in the Stripe Dashboard.
- Configure the exact webhook signing secret in the production server environment.
- Configure Checkout `success_url` and `cancel_url` to the deployed Client result pages; these URLs do not confirm payment.
- Do not use localhost as a production webhook endpoint.
- Test the complete Checkout Session creation → Stripe-hosted Checkout → signed webhook → signature verification → idempotent payment/order/stock update → frontend result-page status lookup flow.
- Confirm production merchant-country eligibility, account capabilities, presentment currency and settlement currency before enabling live keys.

### 19.4 Final deployment test

Test the deployed application itself, not only localhost. Test public pages, all role dashboards, page reloads, protected APIs, search/filter/sort/pagination, AI, and payment callbacks.

---

## 20. Git Commit Requirements

The assignment explicitly requires a minimum number of meaningful commits:

| Area | Minimum |
|---|---:|
| Client / frontend | **20 meaningful commits** |
| Server / backend | **12 meaningful commits** |

Commit messages must be descriptive and each commit should represent a meaningful unit of work. Do not create empty commits or make many meaningless commits just to reach the count.

Suggested commit-message style:

```text
feat(client): build responsive public navbar and footer
feat(client): implement harvest batch listing and details
feat(server): add crop module with CRUD services
feat(server): confirm Stripe Checkout payments through verified webhooks
fix(server): prevent batch overselling with atomic stock update
```

Track client and server commit counts separately so the final minimums are clear.

---

## 21. README.md Requirements

The repository must include a `README.md` containing:

1. Project name: KrishiHaat.
2. Project purpose / short overview.
3. Live frontend URL.
4. Admin login credentials for evaluation (use a seeded demo account; never put real secrets in the README).
5. Key features.
6. Technologies and npm packages used.
7. Setup / run instructions for client and server.
8. Environment variables required, with descriptions and safe example placeholders.
9. AI feature explanation: what it does and who uses it.
10. Payment note: Stripe Checkout test mode, webhook setup and how to test it.
11. Demo/test accounts if provided.

The assignment explicitly calls out project name, purpose, live URL, admin credentials, key features and npm packages; the additional setup information makes the project usable for evaluation.

---

## 22. Optional Enhancements — No Assignment Marks

The assignment says to complete **2 to 5** of these to differentiate the project. They carry no marks, so complete all mandatory requirements and all four challenges first.

1. **Rating & Review:** after an order is delivered, buyer can rate the batch from 1–5 stars and write a short review; show farm average rating on batch cards.
2. **Second AI feature:** add another Gemini feature from the AI ideas, or AI image generation for a batch banner.
3. **Invoice PDF:** buyer can download a PDF invoice for a paid order.
4. **Bangla / English toggle:** switch main public pages between Bangla and English.
5. **Dark / Light mode:** add theme switching for public site and dashboard.

**Collection constraint warning:** The mandatory data design says exactly five application collections. Do not implement optional reviews by silently adding a sixth collection. Before adding optional features that require persistent new data, decide how they can fit the five-collection restriction or seek clarification from the assignment owner.

---

## 23. A-to-Z Implementation Roadmap

The phases below are an execution sequence for implementing the assignment. They are not additional marks or new product requirements. Finish and verify one phase before depending on it in the next.

### Phase 0 — Requirement Freeze and Project Setup

- [ ] Keep this specification in the repository, for example `docs/assignment-requirements.md`.
- [ ] Create the repository root `KrishiHaat/`.
- [ ] Create two separate root-level folders: `client/` for the Next.js frontend and `server/` for the Express backend.
- [ ] Keep separate `package.json` files, dependencies, scripts and lockfiles in `client/` and `server/`.
- [ ] Initialise the Next.js App Router application inside `client/` only.
- [ ] Initialise the Node.js + Express application inside `server/` only.
- [ ] Configure TypeScript or JavaScript consistently.
- [ ] Configure formatting, linting and scripts.
- [ ] Create `.env.example` files and add actual environment files to `.gitignore`.
- [ ] Prepare production frontend/server URL configuration.

**Exit criteria:** frontend and backend start locally; no real secrets are committed.

### Phase 1 — MongoDB, BetterAuth and User Foundation

- [ ] Connect MongoDB.
- [ ] Configure BetterAuth MongoDB adapter.
- [ ] Configure `additionalFields` for role, phone, district, address, farmName and isVerified.
- [ ] Confirm the application uses one users collection, not a duplicate.
- [ ] Implement registration and login.
- [ ] Implement Google login.
- [ ] Enforce user/operator-only public registration on both client and server.
- [ ] Set operator verification false by default.
- [ ] Establish a secure admin provisioning/seed process because public registration cannot create an Admin.
- [ ] Implement session/token persistence and authenticated user retrieval.
- [ ] Wire the JWT required by Challenge 2.

**Exit criteria:** user and operator can register/login; Google login works; public registration cannot create an Admin; a seeded Admin can log in.

### Phase 2 — Shared Frontend Layout and Design System

- [ ] Define original KrishiHaat design direction, typography, colours, spacing and reusable components.
- [ ] Build responsive sticky navbar and mobile hamburger menu.
- [ ] Build account dropdown with name, role badge, dashboard link and logout.
- [ ] Build footer with required links, contact details and new X logo.
- [ ] Build public layout and dashboard layout.
- [ ] Build responsive sidebar and dashboard top bar.
- [ ] Build reusable batch card, status badge, form controls, tables/cards, modal and empty state.
- [ ] Test mobile, tablet and desktop layouts.

**Exit criteria:** shared layouts are consistent and usable at required screen sizes.

### Phase 3 — Crop Module and Admin Crop Management

- [ ] Create Crop Mongoose model and module route/controller/service.
- [ ] Implement public active-crop listing.
- [ ] Implement Admin crop create/read/update/delete.
- [ ] Implement activate/deactivate.
- [ ] Block deletion when a batch references the crop.
- [ ] Validate unique crop name and allowed categories.
- [ ] Build Admin crop table and add/edit modal/page.

**Exit criteria:** Admin can manage crop master data; inactive crops cannot be used for new batches.

### Phase 4 — Batch Module and Operator Verification

- [ ] Create Batch Mongoose model and feature module.
- [ ] Implement operator verification status and dashboard banner.
- [ ] Block unverified operator from Add Batch and batch mutations.
- [ ] Implement batch create from an active crop.
- [ ] Populate operator identity from authenticated user.
- [ ] Initialise `availableKg` from `totalKg` and status as `open`.
- [ ] Implement public batch list and batch details APIs.
- [ ] Implement owner-only batch list/detail/order access.
- [ ] Implement edit restrictions, delete restrictions and status transitions.
- [ ] Implement sold / total kg calculations for display.

**Exit criteria:** verified operators can manage only their own eligible batches; all batch rules are enforced server-side.

### Phase 5 — Public Home, Batch Listing and Details UI

- [ ] Build Home hero with the two required actions.
- [ ] Add Motion animations to hero and batch cards.
- [ ] Show six latest eligible open batches.
- [ ] Build four-step How It Works section.
- [ ] Build one additional themed section.
- [ ] Build responsive `/batches` grid.
- [ ] Build batch detail page with all required data and availability progress.
- [ ] Build sold-out and empty states.
- [ ] Build About / How It Works page.

**Exit criteria:** public discovery pages meet all required content and responsive design requirements.

### Phase 6 — Buyer Order Module

- [ ] Create Order Mongoose model and feature module.
- [ ] Implement protected create-order API.
- [ ] Derive buyer identity from verified token/session.
- [ ] Validate batch state, harvest date, minimum quantity and available quantity.
- [ ] Calculate total on the server.
- [ ] Save the pending/unpaid order; create a linked pending payment-attempt document when starting Stripe Checkout in Phase 7.
- [ ] Build pre-order form with read-only buyer name/email.
- [ ] Add live price summary.
- [ ] Build User overview and My Orders pages.
- [ ] Restrict buyer orders to authenticated buyer identity.

**Exit criteria:** buyer can create a valid pending order; invalid quantities and unauthorized roles are rejected.

### Phase 7 — Stripe Checkout and Webhook Payment Module

- [ ] Verify a legitimate Stripe account is available in a supported merchant country before planning live activation.
- [ ] Confirm account-specific presentment currency and settlement capability; preserve BDT order accounting.
- [ ] Configure Stripe test secret key and webhook signing secret on the server.
- [ ] Create the Payment Mongoose model inside the existing `payments` collection; do not add another collection.
- [ ] Implement protected payment initiation and pending payment-attempt creation.
- [ ] Create Stripe Checkout Sessions on the server using trusted order totals and a deterministic idempotency key.
- [ ] Redirect the client to the returned Stripe-hosted Checkout URL.
- [ ] Implement the raw-body Express webhook endpoint and verify `Stripe-Signature`.
- [ ] Handle required Checkout Session completion, async success/failure and expiration events.
- [ ] Match Session metadata, order/payment IDs, amount and currency against stored records.
- [ ] Make webhook processing idempotent and safe for duplicate/out-of-order events.
- [ ] Update payment/order/stock only after verified success; use an atomic conditional stock update.
- [ ] Preserve `refund_pending` when a paid order cannot be fulfilled; do not claim a refund before confirmation.
- [ ] Build payment success/fail/cancel pages that fetch authoritative status from the server.
- [ ] Build buyer payment history with Stripe payment identifiers and status.

**Exit criteria:** Stripe test-mode Checkout works end-to-end through a verified webhook; a browser redirect or forged webhook cannot mark an order paid; duplicate webhook delivery cannot deduct stock twice.

### Phase 8 — Operator Dashboard

- [ ] Build operator overview stats using aggregation.
- [ ] Build Add Batch form with active crop dropdown and all validations.
- [ ] Build My Batches page with edit/delete/status actions.
- [ ] Build batch cancellation confirmation warning.
- [ ] Build batch buyer/order list and summary.
- [ ] Ensure all APIs filter by authenticated operator email and verify ownership.

**Exit criteria:** operator can see and manage only their own batches/orders and valid status transitions.

### Phase 9 — Admin Dashboard and Analytics

- [ ] Build Admin overview aggregate stats.
- [ ] Show operator verification waiting count.
- [ ] Build one aggregation-backed chart.
- [ ] Build Manage Users with role filter and verify/unverify actions.
- [ ] Build All Batches read-only table and status filter.
- [ ] Build Transactions table, status filter and succeeded-payment revenue total.
- [ ] Verify all Admin APIs require Admin middleware.

**Exit criteria:** Admin can manage and monitor the entire platform through protected routes.

### Phase 10 — Profile and Gemini AI

- [ ] Build shared profile page for all roles.
- [ ] Update profile photo/name and refresh navbar/top bar state without logout.
- [ ] Select and implement at least one Gemini feature.
- [ ] Keep Gemini key on server only.
- [ ] Create `modules/ai` endpoint/service/controller.
- [ ] Add role protection appropriate to the chosen AI feature.
- [ ] Include relevant crop/batch data in prompts where useful.
- [ ] Implement loading, empty and friendly error states.
- [ ] Add navbar/dashboard entry point.
- [ ] Document AI behaviour in README.

**Exit criteria:** profile updates work; AI is useful, integrated and server-key protected.

### Phase 11 — Complete the Four Challenges

- [ ] Challenge 1: server-side search by batch title/crop name.
- [ ] Challenge 1: server-side category and district filters.
- [ ] Challenge 1: server-side sort modes.
- [ ] Challenge 1: preserve parameters in URL.
- [ ] Challenge 2: `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin`.
- [ ] Challenge 2: correct 401 and 403 responses.
- [ ] Challenge 2: verified operator required for batch create/change.
- [ ] Challenge 2: derive all private data ownership from token email.
- [ ] Challenge 3: 9 records per page and Previous/Next/page numbers.
- [ ] Challenge 3: backend returns total, page and totalPages.
- [ ] Challenge 3: reset page to 1 after query changes.
- [ ] Challenge 4: use atomic conditional `$inc` stock update only after a signature-verified Stripe paid webhook.
- [ ] Challenge 4: when stock update fails, set cancelled/refund_pending and preserve the succeeded Stripe payment record for refund reconciliation.
- [ ] Test duplicate webhook delivery, out-of-order payment events and concurrent attempts for the last available quantity.

**Exit criteria:** all four challenges work through the real API and database, not just a visual frontend demonstration.

### Phase 12 — Global UX, Error Handling and Data Seeding

- [ ] Add loading skeletons/spinners for public and dashboard routes.
- [ ] Add custom farm-themed 404 page and Back to Home action.
- [ ] Add toasts to all required actions and error cases.
- [ ] Remove browser alerts.
- [ ] Add friendly empty states.
- [ ] Add confirmation modals for delete/cancel.
- [ ] Seed at least 8 crops.
- [ ] Seed at least 2 verified operators.
- [ ] Seed at least 10 batches with varied states, including sold out/dispatched/delivered.
- [ ] Seed a few paid orders.
- [ ] Seed a safe Admin demo account.

**Exit criteria:** the application looks complete with realistic demo data and has consistent loading/error/empty feedback.

### Phase 13 — QA, Production Deployment and Submission

- [ ] Test all routes directly and through navigation.
- [ ] Test page reload on every public and private route.
- [ ] Test persistent login after private-route reload.
- [ ] Test all three roles and forbidden-route behaviour.
- [ ] Test operator verification restrictions.
- [ ] Test crop deletion restriction.
- [ ] Test batch edit/delete/status rules.
- [ ] Test buyer order validation and ownership privacy.
- [ ] Test Stripe Checkout success, failure, cancel, expiration and webhook retry flows in test mode.
- [ ] Test overselling race condition.
- [ ] Test AI success, provider failure and quota/rate limit handling.
- [ ] Test server-side search/filter/sort/pagination with URL reload.
- [ ] Test responsive UI on mobile/tablet/desktop.
- [ ] Verify production CORS, BetterAuth trusted origins and callback URLs.
- [ ] Confirm there are no production CORS/404/504 errors.
- [ ] Reach at least 20 meaningful frontend commits and 12 meaningful backend commits.
- [ ] Write complete README with live link, admin credentials, features and packages.
- [ ] Confirm environment secrets are not committed.
- [ ] Verify the live link from a clean browser session.

**Exit criteria:** deployed site and API work reliably, all 60-mark requirements are demonstrably complete, and the repository contains the required documentation and commit history.

---

## 24. API Capability Checklist

The assignment gives examples of endpoint paths rather than a mandatory exhaustive API contract. The backend must expose equivalent capabilities and apply the required middleware. This checklist consolidates the necessary operations.

| Feature | Required capability | Access |
|---|---|---|
| Authentication | Register, login, Google login, current session/user, logout | Public/authenticated as appropriate through BetterAuth |
| Profile | Read and update own profile | Any authenticated role |
| Crops | List active crops | Public |
| Crops | Create, update, activate/deactivate, delete | Admin |
| Batches | List with search/filter/sort/pagination | Public |
| Batches | Get detail by ID | Public |
| Batches | Create | Verified Operator |
| Batches | Update own open batch | Verified owner Operator |
| Batches | Delete eligible own batch | Owner Operator |
| Batches | Change permitted status | Owner Operator |
| Batches | List orders for a batch | Owner Operator |
| Buyer orders | Create pre-order | User |
| Buyer orders | List own orders and filter statuses | User |
| Payments | Create Stripe Checkout Session | User / protected order flow |
| Payments | Receive and verify Stripe webhook | Signed webhook flow; verify signature and state before fulfilment |
| Payments | List own payment history | User |
| Operator analytics | Aggregated own batch/sales/revenue stats | Operator |
| Admin users | List users and verify/unverify operators | Admin |
| Admin monitoring | List all batches and all payments | Admin |
| Admin analytics | Aggregated stats and chart data | Admin |
| AI | Gemini-powered feature endpoint | Role appropriate to the selected feature |

---

## 25. Final Acceptance Checklist — Use Before Submission

### Product and architecture

- [ ] Project is clearly KrishiHaat, not a copied module/assignment project.
- [ ] Next.js App Router frontend is used.
- [ ] Express backend follows feature-based modular pattern.
- [ ] Every backend feature module separates route, controller, service and model as required.
- [ ] MongoDB and Mongoose are used.
- [ ] Exactly five application collections are used: users, crops, batches, orders, payments.
- [ ] BetterAuth user data is not duplicated into another application users collection.

### Authentication and roles

- [ ] User and Operator registration works.
- [ ] Admin cannot be selected on registration and cannot be created by role tampering.
- [ ] Google login works and assigns `user` by default.
- [ ] Operator is unverified at registration.
- [ ] Admin can verify/unverify operators.
- [ ] Verified operator restriction is enforced on the server.
- [ ] JWT Bearer-token flow works for protected APIs.
- [ ] Missing/invalid token returns 401.
- [ ] Wrong role returns 403.
- [ ] Ownership checks use token identity, never client-supplied email.
- [ ] Private routes survive browser reload without losing login.

### Crops, batches and orders

- [ ] Crop CRUD and active/inactive behaviour work.
- [ ] Used crops cannot be deleted.
- [ ] Only active crops are available for new batches.
- [ ] Batch creation copies operator identity from authenticated user.
- [ ] Batch edit/delete restrictions work.
- [ ] Batch state machine is enforced.
- [ ] Buyer can order only open, non-expired, available batches.
- [ ] Quantity is a whole number and respects minimum/available kg.
- [ ] Amount is calculated on the server.
- [ ] Buyer sees only their own orders.
- [ ] Operator sees only their own batches and related orders.

### Payments and stock safety

- [ ] Stripe Checkout test-mode integration works.
- [ ] Webhook signature is verified against the exact raw request body.
- [ ] Checkout Session, PaymentIntent (when present), order/payment metadata, amount and currency are checked against database records.
- [ ] Pending, succeeded, failed, cancelled and refund_pending payment states are recorded correctly.
- [ ] Duplicate and out-of-order webhook events cannot fulfil an order twice.
- [ ] Stock decreases only after a verified paid webhook.
- [ ] Stock update is atomic and conditional.
- [ ] Available quantity can never become negative.
- [ ] Sold-out race outcome is cancelled/refund_pending with the succeeded Stripe payment record preserved.
- [ ] Refund is not marked complete until Stripe confirms it.
- [ ] Stripe merchant-country, presentment-currency and settlement eligibility have been documented before live activation.

### Dashboards and AI

- [ ] User overview has all four required stats.
- [ ] User order page has filters and status/payment badges.
- [ ] User payment history is available.
- [ ] Operator overview stats use aggregation.
- [ ] Operator batch/order pages contain all required fields and actions.
- [ ] Admin overview stats use aggregation and include one chart.
- [ ] Admin crop/user/batch/transaction pages work.
- [ ] Gemini feature is genuinely integrated into KrishiHaat.
- [ ] Gemini key is server-only.
- [ ] AI has loading and friendly error handling.

### Challenge marks

- [ ] Search by title/crop runs on server.
- [ ] Category and district filters run on server.
- [ ] Sort modes run on server.
- [ ] URL preserves search/filter/sort values.
- [ ] 9-per-page server-side pagination works.
- [ ] Pagination resets when search/filter/sort changes.
- [ ] All four challenges have been tested.

### UI, seed and deployment

- [ ] Navbar/footer and role-based dropdown are complete.
- [ ] Public and dashboard layouts are separate.
- [ ] Motion animation is present on hero and batch cards.
- [ ] Loading states exist on public and dashboard routes.
- [ ] Custom 404 page has farm-themed illustration and Back to Home.
- [ ] Toasts replace browser alerts.
- [ ] Empty states and destructive-action confirmations exist.
- [ ] At least 8 crops, 2 verified operators, 10+ batches and some paid orders are seeded.
- [ ] Mobile/tablet/desktop layouts are checked.
- [ ] Production has no CORS/404/504 errors.
- [ ] Every route reload works.
- [ ] BetterAuth trusted origins and CORS include production frontend domain.
- [ ] Stripe Dashboard points to the deployed Express webhook endpoint and the production webhook signing secret is configured.
- [ ] Frontend has at least 20 meaningful commits.
- [ ] Backend has at least 12 meaningful commits.
- [ ] README contains project purpose, live link, admin credentials, features and packages.
- [ ] No secrets are committed.

---

## 26. Important Clarifications to Keep in Mind

The following points are easy to misunderstand and can cause implementation mistakes:

1. **Five collections means five application collections.** BetterAuth's automatically created auth-support collections are explicitly excluded from the count. The application users data should still be the BetterAuth user collection.
2. **Sold Out is not listed as a batch status.** The persisted status enum is only `open`, `dispatched`, `delivered`, `cancelled`. Use `availableKg === 0` for the Sold Out badge and ordering restriction.
3. **Only webhook-confirmed payments reduce stock.** Creating an order, creating a Checkout Session or returning from Stripe Checkout must not decrease `availableKg`; the signed Stripe webhook is the payment confirmation source of truth.
4. **Client validation is not enough.** Order quantity, amount, role, operator verification, ownership and payment validity must be checked by the server.
5. **Challenge 2 explicitly requires JWT Bearer tokens.** Ensure the BetterAuth integration supports the token flow expected by the Express middleware.
6. **The four challenge requirements are compulsory for the 10 challenge marks.** They are not among the optional enhancements.
7. **AI is mandatory.** At least one useful Gemini feature must be accessible inside the application.
11. **Stripe eligibility is a deployment gate.** Bangladesh is not on Stripe's current standard merchant-country list. Do not enable live payments without a legitimately eligible account in a supported country and confirmed account-specific currency/settlement capabilities.
8. **The deployed application is what must work.** Local success does not compensate for broken production routes, refresh behaviour, CORS or payment callbacks.
9. **The design must be original.** Reference websites are inspiration only; copying a previous assignment or module project risks zero marks.
10. **Optional enhancements come after mandatory scope.** They carry no marks and must not break the exact-five-collections requirement.

---

## 27. Submission Deliverables

Before submitting, make sure the following are ready:

- [ ] Live frontend URL.
- [ ] Production backend/API URL (where applicable).
- [ ] Working demo Admin credentials in README.
- [ ] Working buyer and operator demo accounts, if provided.
- [ ] Git repository with at least 20 meaningful client commits and 12 meaningful server commits.
- [ ] Complete `README.md`.
- [ ] `.env.example` files without secrets.
- [ ] Seeded production/demo data.
- [ ] Working Stripe Checkout test-mode flow with verified production-ready webhook handling; live mode only after legitimate account and currency eligibility is confirmed.
- [ ] Working Gemini AI feature.
- [ ] All four challenge implementations.
- [ ] All routes and private-route reloads verified in production.

**Definition of done:** KrishiHaat is not complete merely because the landing page looks finished. It is complete when all required roles, data rules, workflows, dashboards, webhook payment confirmation, AI integration, four challenges, responsive pages, production deployment and submission evidence work together as specified above.

---

## 28. Stripe Official References and Implementation Notes

Use Stripe's official documentation as the primary technical reference. Re-check it during implementation because API versions and account availability can change.

- [Stripe global availability](https://stripe.com/global) — supported merchant countries and regions.
- [Requirements to open a Stripe account in another country](https://support.stripe.com/questions/requirements-to-open-a-stripe-account-in-another-country?locale=en-US) — legal entity, tax ID, physical location, phone, identity, website and physical bank-account requirements.
- [Stripe Checkout documentation](https://docs.stripe.com/payments/checkout) — hosted Checkout and Session creation.
- [Stripe Checkout Session API](https://docs.stripe.com/api/checkout/sessions) — server-side Checkout Session creation and retrieval.
- [Stripe Webhooks](https://docs.stripe.com/webhooks) — webhook endpoint setup, event handling and signature verification.
- [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment) — fulfilment should be driven by webhook events rather than the browser redirect.
- [Stripe supported currencies](https://docs.stripe.com/currencies) — presentment/settlement distinctions, currency-specific rules and integer minor-unit amounts.
- [Stripe API keys](https://docs.stripe.com/keys) — test/live keys and secret-key handling.
- [Stripe CLI](https://docs.stripe.com/cli) — local webhook forwarding and event testing.

### 28.1 Current account/currency check (19 December 2026)

The Stripe global availability page currently does not list Bangladesh as a standard supported merchant country. Stripe's cross-country onboarding guidance requires a genuine legal entity and other country-specific supporting details in the country where the account is opened. Currency support is account-country and payment-method dependent; presentment currency and settlement currency are separate concepts. A general currency list must not be treated as a guarantee that a particular account can present and settle a currency.

Before live integration is enabled, record in project documentation:

1. The legal business country of the Stripe account.
2. The account's approved capabilities and verification status.
3. The selected presentment currency and whether it is available for the account/payment methods.
4. The settlement currency and bank account eligibility.
5. Whether BDT can be used directly; if not, the approved FX source, rate timestamp and rounding policy.
6. The configured live webhook endpoint and signing secret.

### 28.2 Assignment deviation record

The original Assignment 10 brief explicitly names SSLCommerz sandbox. This project architecture deliberately selects Stripe Checkout + Webhooks at the user's request. This change does not amend the assignment brief itself. Get written instructor approval if the grading rubric requires SSLCommerz; otherwise, the payment-gateway portion may be considered non-compliant even when the Stripe implementation works correctly.

