# KrishiHaat — Pre-Implementation UI Audit Report

**Audit date:** 20 December 2026
**Audit type:** Read-only pre-implementation audit (no UI built, no existing project file modified, no `server/` change, no commit/push)
**Design authority:** `docs/Krisihat_UI/` (Google Stitch export) — the **only** visual source of truth
**Report status:** Awaiting user approval before Phase 01

---

## 0. Audit Scope, Method and Export Inventory

### 0.1 What was inspected

- Every file under `KrishiHaat/docs/Krisihat_UI/` — **202 files**:
  - `krishihaat_design_system.md` (1 file, 220 lines, read in full)
  - **75 `code.html` exports** in 75 folders (all parsed and read through structured digests: headings, links, buttons, inputs, selects, images, component IDs, data hooks, inline scripts, visible text)
  - **126 PNG images** (hash, dimensions, references checked)
- Client foundation (`client/`): `package.json`, `next.config.ts`, `tsconfig.json`, `.env.example`, `src/app/layout.tsx`, `src/styles/globals.css`, every file in `src/lib/`, test titles in `client/tests/` (37 unit tests in 4 files + 1 integration suite), empty placeholder folders.
- Server foundation (`server/`, read-only): `package.json`, `.env.example`, `src/app.ts`, `src/server.ts`, `src/config/*`, `src/middlewares/*`, all five models, `src/types/*`, `src/utils/*`, file inventory of `src/` and `tests/`.
- Specification: `README.md`, `docs/architecture.md`, `docs/database-design.md` (headings), `docs/assignment-requirements.md` (routes §8.4, auth/roles, dashboards, payments §13, AI §14, quality §15, UI §16, challenges §17, API checklist §24, acceptance §25).
- Confirmed the old `docs/ui-cleanup-backup/` directory does **not** exist anywhere in the project (nothing old to reuse; only non-visual logic in `client/src/lib` is reused).

Helper scripts used for analysis were written **outside** the project in `C:\Users\Lenovo\AppData\Local\Temp\opencode\audit\` (not part of the repo).

### 0.2 Canonical export location and duplicates

| Location | Status | Recommendation |
|---|---|---|
| `KrishiHaat/docs/Krisihat_UI/` (extracted 8:02 AM) | **Canonical** — in-project, 202 files, byte-identical (MD5 verified) to the copies below | Use this as the single design reference |
| `C:\Users\Lenovo\Desktop\Krisihat_UI` (7:51 AM) | Byte-identical duplicate outside the project | Redundant — ignore / safe to archive or delete later (not touched in this audit) |
| `C:\Users\Lenovo\Desktop\Krisihat_UI.zip` (235,529,645 bytes) | Byte-identical archive of the same export | Redundant — ignore |

### 0.3 Count correction (important)

The brief mentioned "25 desktop/mobile pairs" and "25 interaction/state exports". The actual export contains:

- **26 desktop/mobile screen pairs = 52 screen exports**
- **23 interaction/state-board exports**
- **52 + 23 = 75 HTML exports** ✔ (matches the file count)

All 75 are covered in Sections 2–4.

### 0.4 Nature of the exports (what they are and are not)

- Each export is a **standalone static HTML mockup**: Tailwind CDN (`cdn.tailwindcss.com?plugins=forms,container-queries`) + inline `tailwind-config` duplicating the design tokens + Google Fonts links (Crimson Pro 600, PT Sans 400/700, Spline Sans Mono 500, Material Symbols Outlined) + inline `<style>` (`.material-symbols-outlined`, `[hidden]{display:none!important}`) + inline vanilla-JS IIFEs for drawers/modals/state toggles.
- Exports are **not** React components and contain **no** routing, API calls, forms submission, or real auth. Every form is `novalidate` with JS-only visual feedback.
- Exports contain **review-only controls** (state switchers, "Preview Loading Skeleton" buttons, "Preview Shared Profile by Authenticated Role" buttons) that must be stripped in production (Section 3.5).
- Desktop frames are fixed-width (`w-[1280px]` inside 1440px, some `w-[1160px]`/`w-[1120px]`); mobile frames are 390px. They must be rebuilt as responsive layouts (375–390 / 768 / 1280–1440).
- Several export data tables are rendered by inline scripts from **fabricated sample arrays** (including remote `lh3.googleusercontent.com` thumbnail URLs and 4 non-existent local `../../images/*.jpg` paths). **None of that sample data may be copied into the app** (Section 8.4).
- Export navigation links are mockup paths (`../krishihaat-homepage-desktop/HomepageDesktop.html`, `#login`, `#register`, `#orders`, `#profile`, `screens/...`) and must be rebuilt as real Next.js routes (Section 2.3).

### 0.5 Image asset audit

| Metric | Result |
|---|---|
| Image files | 126, all PNG, located in `images/` subfolders of 40 of the 75 export folders (`code.html` + `images/` only) |
| Total size | **226.82 MB** (~1.6–2.1 MB per PNG) |
| Unique image hashes | **22** (17 duplicate groups → 104 duplicate copies) |
| Largest duplication | One shared photo is copied into 29 folders; another into 26; another into 18; another into 14; another into 6 |
| Unique `image_1.png` hero photos | 8 distinct files across the 40 folders that have images |
| Local `images/…` references | 0 missing, 0 unreferenced |
| Broken references | 5 desktop/mobile screens reference non-existent `../../images/*.jpg` paths in script data/`data-thumb`: `batch_details` (desktop + mobile: `crop_himsagar_mango.jpg`, `mango_gallery_orchard.jpg`, `mango_gallery_sliced.jpg`, `mango_gallery_crate.jpg`), `admin_all_harvest_batches_desktop`, `admin_manage_crops_desktop`, `admin_transactions_desktop` |
| Remote sample images | 33 `https://lh3.googleusercontent.com/...` URLs inside desktop admin/crop sample-data arrays (fabricated data — do not ship) |
| `client/public/` | Empty (only `.gitkeep`) — no image asset exists in the client yet |

None of the PNGs are optimized, sized, or named for the app. A curated, optimized subset must be chosen for `client/public/` in Phase 01 (WebP/AVIF + `next/image` sizes), with the rest treated as reference only.

---

## 1. Project Readiness

### 1.1 Readiness summary

| Area | State | Ready? |
|---|---|---|
| Next.js 16.5.3 / React 19.3.1 / Tailwind 4.3.3 scaffold | Installed; `next.config.ts` has `cacheComponents: true`, `partialPrefetching: true`, `@tailwindcss/turbopack` loader | ✔ Foundation only |
| Design tokens in CSS | `globals.css` contains only Tailwind import + `--background/--foreground`; **not even imported by `layout.tsx`** | ✘ Must be built |
| Fonts | `src/lib/fonts.ts` defines Crimson Pro (400/600), PT Sans (400/700), Spline Sans Mono (500) matching the design system — **unused** | ✔ Reusable |
| App shell / routes | `src/app/` has only `layout.tsx` (renders bare `<main>{children}</main>`), `favicon.ico`, `api/auth/[...all]/route.ts`. **No `page.tsx`, no other routes, no `not-found.tsx`, no loading/error files** | ✘ Must be built |
| UI library | No shadcn/ui, sonner, motion, recharts, lucide-react, zod, stripe SDK in client or server | ✘ Must add (see Section 8) |
| Auth server (client-side BetterAuth) | `src/lib/auth.ts` configured (Mongo adapter, email+password, optional Google, JWT EdDSA plugin, field policies); `api/auth/[...all]` mounted | ◐ Partial (no email verification, no password reset, no session provider/guards in UI) |
| Auth client libs | `auth-client.ts` (`createAuthClient` + `inferAdditionalFields` + `jwtClient`), `auth-token.ts` (`getAccessToken`), `api-client.ts` (`createProtectedApiClient`, `publicApiRequest`, typed errors) | ✔ Reusable |
| Auth validation/policy | `auth-policy.ts`, `auth-validation.ts`: 64 districts, roles, phone/email regex, password rules, `validateRegistrationProfile/Input`, `validateProfileUpdate`, privilege-field guards | ✔ Reusable (policy decisions pending) |
| Server API | Express app with `GET /health`, `GET /health/ready`, CORS, JSON parser, 404 + error handler. **No `/api/*` feature route exists.** Feature routers are "mounted in later phases" | ✘ Blocked for data-backed UI |
| Server models | 5 Mongoose models (`users`, `crops`, `batches`, `orders`, `payments`) + indexes + enums; auth middleware (`verifyToken`, role, `requireVerifiedOperator`) + JWKS verification + ownership utility exist | ✔ Reusable (no routes/controllers/services) |
| Stripe / Gemini / uploads | No code, no SDKs, no env values (`STRIPE_*`, `GEMINI_API_KEY` placeholders only). `docs/architecture.md` §payments confirms webhook not mounted | ✘ Blocked |
| Seed data | None (no seed script; README lists seeds as not implemented) | ✘ Blocked for realistic UI validation |
| Documentation | `README.md`, `architecture.md`, `database-design.md`, `assignment-requirements.md` present; **design system references sticker sheets that are absent** (`@components/badge.html`, `button.html`, `card.html`, `skeleton.html`, `typography.html`) | ◐ Partial |
| Tests | Client: 37 unit tests + 1 integration suite (auth). Server: unit + gated DB integration tests | ✔ Existing tests only cover auth/api-client libs |

**Verdict:** The project is **not ready for data-backed screens** — every feature API is missing and several contracts are undefined. It **is ready to begin Phase 01 (design foundation + app shell + static public pages)** once the open decisions in Section 8.5 are approved.

### 1.2 Client scaffolding details that affect UI work

- `client/src/app/layout.tsx` does **not** import `src/styles/globals.css` and does **not** apply `fonts` from `fonts.ts`. Tailwind is currently inactive in the rendered app.
- `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true` — Next 16.5 conventions differ from older versions; read `client/node_modules/next/dist/docs/` before coding (per `client/AGENTS.md`).
- `src/lib/env.ts` exposes `clientEnv = { apiUrl, stripePublishableKey }`. `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is empty and unused (Checkout is server-redirect based; no client Stripe.js code needed unless later decided).
- `src/lib/api-client.ts` accepts a relative path, builds `${apiUrl}${path}`, attaches a fresh Bearer token, parses `message`/`code` errors, supports JSON/FormData, `cache: "no-store"`. Server errors today return `{ success: false, message }` (no `code` field from Express error handler yet).
- Placeholder folders exist (empty, `.gitkeep`): `components/{layout,shared,ui}`, `features/{ai,auth,batches,crops,dashboards,orders,payments}`, `hooks`, `providers`, `types` — they define the intended feature-based structure.

### 1.3 Server state relevant to the UI

- **Existing routes:** only `GET /health`, `GET /health/ready`. Any call to `/api/...` currently returns `404 Route not found: METHOD url`.
- **Existing reusable server pieces:** `verifyToken` (JWKS-verified JWT → reloads user from DB → authoritative role/`isVerified`), `createRoleMiddleware` (`verifyUser`, `verifyOperator`, `verifyAdmin`), `requireVerifiedOperator` (403 message includes `OPERATOR_NOT_VERIFIED`), `errorHandler` → `{ success: false, message }`, `notFound` → 404, `AppError`, `assertResourceOwner`, env validation (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY`, `GEMINI_API_KEY` defined but unused).
- **Model facts that drive UI contracts:**
  - `User`: `name, email, emailVerified, image?, role (user|operator|admin), phone?, district?, address?, farmName?, isVerified (bool, default false), timestamps`. No "rejected"/"not approved" verification state; no human-readable codes.
  - `Crop`: `name (unique), category ∈ {Fruit, Vegetable, Rice & Grain, Fish, Honey & Dairy, Spice}, image, season, description, isActive, timestamps`.
  - `Batch`: `cropId, cropName, category, title, description, image, district, harvestDate, totalKg, availableKg, pricePerKg, minOrderKg, deliveryCharge (required, no default), status ∈ {open, dispatched, delivered, cancelled}, operatorName, operatorEmail, farmName, timestamps`; virtual `isSoldOut`.
  - `Order`: `batchId, batchTitle, cropName, image, harvestDate, operatorEmail, farmName, buyerName, buyerEmail, buyerPhone, deliveryAddress, deliveryDistrict, quantityKg, pricePerKg, deliveryCharge, totalAmount (computed), status ∈ {pending, confirmed, dispatched, delivered, failed, cancelled}, paymentStatus ∈ {unpaid, paid, refund_pending}, timestamps`. **No order number, no payment reference field.**
  - `Payment`: `orderId, batchId, stripeCheckoutSessionId?, stripePaymentIntentId?, stripeCustomerId?, orderAmountBdt, amount, currency, status ∈ {pending, succeeded, failed, cancelled, refund_pending, refunded}, stripePaymentStatus?, paymentMethodType?, processedStripeEventIds[], stripeRefundId?, buyerEmail, operatorEmail, cropName, timestamps`. **No payment number field.**

---

## 2. Screen-to-Route Mapping

### 2.1 The 26 screens → Next.js routes

Route names below follow the spec §8.4 inventory except where marked **NEW** (export-only route not in the spec) — those need explicit approval.

| # | Screen | Desktop export folder | Mobile export folder | Target route (App Router) | Access rule | Notes / gaps |
|---|---|---|---|---|---|---|
| 1 | Homepage | `krishihaat_desktop_homepage_1440px` | `krishihaat_mobile_homepage_390px` | `/` (`app/page.tsx`) | Public | Hero, trust strip, "What's Fresh This Season" (live batches from API), "How KrishiHaat Works", story/partner CTA, footer. Export nav uses `#harvest-batches`, `#how-it-works`, `#login`, `#register` hashes — must become real routes |
| 2 | About Us | `krishihaat_about_us_desktop_1440px` | `krishihaat_about_us_mobile_390px` | `/about` | Public | Static editorial content; "Become a Farm Partner"/"Join as a Farm Partner" CTA target needs decision (operator registration vs section) |
| 3 | Harvest Batches (listing) | `krishihaat_harvest_batches_desktop_1440px` | `krishihaat_harvest_batches_mobile_390px` | `/batches` | Public | Server-side search/category/district/sort/pagination via URL search params (spec Challenge 1); 9 per page; 64-district searchable list; mobile filter bottom sheet |
| 4 | Batch Details / Pre-order | `krishihaat_batch_details_pre_order_desktop_1440px` | `krishihaat_batch_details_pre_order_mobile_390px` | `/batches/[id]` | Public view; ordering only for logged-in `user` | 7 batch states (available / low stock / sold out / past date / cancelled / logged-out / operator-admin); pre-order drawer with buyer info + order summary; Continue → server-created Stripe Checkout session. Unknown/invalid id → not-found UI |
| 5 | Custom 404 | `krishihaat_custom_404_not_found_desktop_1440px` | `krishihaat_custom_404_not_found_mobile_390px` | `app/not-found.tsx` (+ reusable `NotFoundView` for batch-not-found and invalid ids) | Public | Editorial SVG illustration; Back to Home, Explore Harvests, Go Back (`history.back()`), helpful links. Must also cover unknown nested routes |
| 6 | AI Assistant | `krishihaat_ai_assistant_desktop_1440px` | `krishihaat_ai_assistant_mobile_390px` | `/ai-assistant` **NEW** (not in spec §8.4) | Public page (in Stitch navbar); sending messages requires login per spec API middleware (`POST /api/ai/...` → `verifyToken` + `verifyUser`) — **decision D1** | Chat UI: suggested prompts, message list, typing indicator, error + Retry, busy/rate-limit state, New Chat reset; disclaimer; discovery cards. No Gemini call from browser |
| 7 | Login | `krishihaat_login_desktop_1440px` | `krishihaat_login_mobile_390px` | `/login` | Public; authenticated → own dashboard | Email/password, remember me, show-password toggle, Google button (only when Google OAuth configured), link to Register, Back to Home. **No "Forgot password?" link in export** — must add link to `/forgot-password` |
| 8 | Register | `krishihaat_register_desktop_1440px` | `krishihaat_register_mobile_390px` | `/register` | Public; authenticated → own dashboard | Name, email, password, confirm, terms checkbox, Google. **No role selector / no farm name field in export** although spec allows public operator registration — **decision D3**; copy mentions 8+ chars and email verification link — **decisions D4, D6**; Terms/Privacy links are `#terms`/`#privacy` placeholders (**D9**) |
| 9 | Forgot Password | `forgot_password_desktop_1440px` | `forgot_password_mobile_390px` | `/forgot-password` **NEW** | Public | Email → generic confirmation ("If an account exists…"), validation, request-failure + Retry; BetterAuth `requestPasswordReset` + email delivery not configured (**D2**) |
| 10 | Reset Password | `reset_password_desktop_1440px` | `reset_password_mobile_390px` | `/reset-password` **NEW** (token from URL query) | Public | New password + guideline checklist (8+, upper+lower, number, special), confirm, error + Retry, success view, expired-token view + Request new link. BetterAuth `resetPassword` flow + email link not configured (**D2, D4**) |
| 11 | Buyer Dashboard Overview | `krishihaat_buyer_dashboard_overview_desktop_1440px` | `krishihaat_buyer_dashboard_overview_mobile_390px` | `/dashboard/user` | `user` only | Dashboard shell (fixed sidebar ≥lg / drawer on mobile, top bar, profile dropdown, logout). 4 summary cards, quick actions, recent orders table, upcoming harvest cards. Display statuses include "Completed" (DB: `delivered`) — mapping needed |
| 12 | Buyer My Orders | `krishihaat_buyer_my_orders_desktop_1440px` | `krishihaat_buyer_my_orders_mobile_390px` | `/dashboard/user/orders` | `user` only | Summary cards, search/status/date/sort filters, table (9/page desktop), order details drawer with progress timeline, payment reference. Mobile cards + filter sheet + details sheet |
| 13 | Buyer Payment History | `krishihaat_buyer_payment_history_desktop_1440px` | `krishihaat_buyer_payment_history_mobile_390px` | `/dashboard/user/payments` | `user` only | Summary cards (Total / Successful / Pending), filters, table (9/page), payment details drawer (session/intent ids, refund info), "Understanding Payment Statuses" help |
| 14 | Operator Dashboard Overview | `krishihaat_operator_dashboard_overview_desktop_1440px` | `krishihaat_operator_dashboard_overview_mobile_390px` | `/dashboard/operator` | `operator` only | Operator shell (Overview, Add New Batch, My Batches, My Profile, Help & Support, Logout). 4 KPI cards, quick actions, batch performance overview (reserved %), recent batches table, recent pre-orders table, tips. Unverified operators see verification gate (see state export) |
| 15 | Operator My Batches | `krishihaat_operator_my_batches_desktop_1440px` | `krishihaat_operator_my_batches_mobile_390px` | `/dashboard/operator/my-batches` | `operator` only (management actions only when verified) | Summary cards, filters, table with actions, edit-batch drawer, action menu (View Orders / Edit / Mark Dispatched / Mark Delivered / Cancel / Delete with rules), confirmation modals. Mobile cards + action sheet |
| 16 | Add New Harvest Batch | `krishihaat_add_new_harvest_batch_desktop_1440px` | `krishihaat_add_new_harvest_batch_mobile_390px` | `/dashboard/operator/add-batch` | **Verified** `operator` only | Two-column form + live preview (desktop); crop select from API, title, description, image upload (drag/drop + preview), 64-district searchable input, future harvest date, total kg, price/kg, min order kg. **Delivery Charge is missing from this form but is a required `Batch` field — decision D5.** Unverified → gate panel. Mobile export uses plain text district input and fewer sample options |
| 17 | Operator Batch Orders | `krishihaat_operator_batch_orders_desktop_1440px` | `krishihaat_operator_batch_orders_mobile_390px` | `/dashboard/operator/my-batches/[id]` | `operator`, batch owner only | Batch info panel, quantity breakdown, 4 summary cards (total orders/active/excluded, kg sold/paid/pending, kg left, revenue from succeeded payments), filters (order status, payment status, date range, sort), table 9/page, order details drawer. Export also links "View Public Batch" → `/batches/[id]`. Not-found/access-denied state required |
| 18 | Admin Dashboard Overview | `krishihaat_admin_dashboard_overview_desktop_1440px` | `krishihaat_admin_dashboard_overview_mobile_390px` | `/dashboard/admin` | `admin` only | Admin shell (Overview, Manage Crops, Manage Users, All Batches, Transactions, My Profile, Help & Support, Logout). Pending-verification alert, 4 KPI cards, "Orders Over Time" chart with 6/12-month select, quick actions (already point to real `/dashboard/admin/*` paths in export), platform status card, recent activity list |
| 19 | Admin Manage Crops | `krishihaat_admin_manage_crops_desktop_1440px` | `krishihaat_admin_manage_crops_mobile_390px` | `/dashboard/admin/crops` | `admin` only | Summary cards, filters (category/season/status/sort), table 9/page, add/edit crop modal (name, category, season, image), activate/deactivate toggle, delete with blocked-deletion modal + "Deactivate instead". **Export filter categories ("Fruits/Vegetables/Grains & Rice/Spices") conflict with DB enum** (missing Fish, Honey & Dairy) |
| 20 | Admin Manage Users | `krishihaat_admin_manage_users_desktop_1440px` | `krishihaat_admin_manage_users_mobile_390px` | `/dashboard/admin/users` | `admin` only | Summary cards (users/buyers/operators/pending), pending banner, search + role/verification/district/sort filters, table 9/page, user details drawer with operator verification block, Verify/Unverify confirm modal. Export district filter lists only 8 sample districts (must use 64) |
| 21 | Admin All Harvest Batches | `krishihaat_admin_all_harvest_batches_desktop_1440px` | `krishihaat_admin_all_harvest_batches_mobile_390px` | `/dashboard/admin/batches` | `admin` only | "Read-Only Monitoring": 4 summary cards, search/filters (crop, operator, district, status, harvest date range, sort), table 9/page, read-only batch details drawer. **Remove "Preview Loading Skeleton" review button.** Mobile: cards + filter sheet + detail sheet |
| 22 | Admin Transactions | `krishihaat_admin_transactions_desktop_1440px` | `krishihaat_admin_transactions_mobile_390px` | `/dashboard/admin/transactions` | `admin` only | "Stripe Checkout · Webhook Verified" badges, financial summary cards (Succeeded revenue, successful/pending/failed counts), search (intent/session/order id, buyer, operator), status/method/currency/date filters, sort, table 9/page, read-only transaction details drawer, status guide. **Remove "Preview Loading Skeleton" button.** Mobile filter sheet has fewer filters than desktop |
| 23 | Payment Success / Order Confirmation | `krishihaat_payment_success_order_confirmation_desktop_1440px` | `krishihaat_payment_success_order_confirmation_mobile_390px` | `/payment/success` | Authenticated buyer (owner of the session/order) | Public compact nav with avatar. States: Confirmed, Processing (webhook delay), Sold Out → Refund Pending, Failed, Cancelled; refresh status button; order summary, payment summary, progress timeline; loading/longer-than-usual/missing reference/order unavailable/details unavailable states |
| 24 | Payment Cancelled | `krishihaat_payment_cancelled_desktop_1440px` | `krishihaat_payment_cancelled_mobile_390px` | `/payment/cancel` | Authenticated buyer (owner) | States: Checkout Cancelled (default), Session Expired, Still Processing, Succeeded Instead, Refund Pending; refresh status; order summary; payment info; "What happens next?"; actions Return to My Orders, Continue to Payment (only when backend permits), Explore Harvests. **Name mismatch:** export folder says "cancelled", spec route is `/payment/cancel` |
| 25 | Payment Failed | `krishihaat_payment_failed_desktop` | `krishihaat_payment_failed_mobile` | `/payment/fail` | Authenticated buyer (owner) | **Folder names lack `_1440px` / `_390px` suffixes.** States: Confirmed Failed, Checkout Expired, Still Processing, Refund Pending; refresh status; order info, payment info, "Why did this happen?", actions Try Payment Again, Return to My Orders, Explore Harvests |
| 26 | My Profile (shared) | `krishihaat_shared_my_profile_desktop_1440px` | `krishihaat_shared_my_profile_mobile_390px` | `/dashboard/profile` | Any authenticated role | Role-adaptive dashboard shell (Buyer / Operator / Admin nav). Profile card, personal info form (photo, name, phone, operator-only farm/group name, 64-district searchable select, address, read-only email and role), account info panel, Save/Discard, unsaved-changes handling. **Remove "Preview Shared Profile by Authenticated Role" switcher.** Photo upload contract missing (**D2/E**) |

### 2.2 Routes in exports but not in the spec (need approval)

| Route | Why it exists | Impact |
|---|---|---|
| `/forgot-password` | Stitch auth flow + BetterAuth reset flow | New page + BetterAuth `sendResetPassword` + email transport |
| `/reset-password` | Stitch auth flow (token in URL) | New page + BetterAuth `resetPassword` + link in reset email |
| `/ai-assistant` | Stitch navbar link (Home, Harvest Batches, About, AI Assistant) and full screen | New public page; spec only defines the API capability `POST /api/ai/...` |

No spec route lacks a Stitch screen; all 23 spec pages are represented (the operator batch-orders page is the export's "Operator Batch Orders" at `/dashboard/operator/my-batches/[id]`).

### 2.3 Navigation rebuild map (mockup link → real destination)

All links below currently point at wrong/hash/relative targets in the exports and **must not be copied**:

| Export location | Mockup target | Real target |
|---|---|---|
| Homepage / mobile drawer / About / 404 / payment pages | `#top`, `#harvest-batches`, `#all-harvests`, `#our-story`, `#how-it-works`, `#story` | `/`, `/batches`, `/about#how-it-works` (or anchor sections defined in About) |
| Homepage | `#login`, `#register`, `#partner-cta`, `#register-partner` | `/login`, `/register`, `/about#partner` or `/register?role=operator` (decision D9) |
| About | `../krishihaat-homepage-desktop/HomepageDesktop.html#how-it-works`, `HarvestBatchesDesktop.html`, `#login`, `#register` | `/`, `/batches`, `/login`, `/register`, `/ai-assistant` |
| AI Assistant | `AIAssistantDesktop.html`, `#facebook/#instagram/#x` | `/ai-assistant`, real social URLs or remove (D9) |
| Login | `#register`, `../…HomepageDesktop.html` | `/register`, `/` (+ add `/forgot-password` link) |
| Register | `.html` links, `#terms`, `#privacy` | `/login`, `/`, real Terms/Privacy pages or remove links (D9) |
| Forgot / Reset Password | `../krishihaat-login-desktop/LoginDesktop.html`, `../krishihaat-homepage-desktop/HomepageDesktop.html`, `#forgot-password` | `/login`, `/`, `/forgot-password` |
| Buyer dashboard | `#overview`, `#orders`, `#payments`, `#profile`, `…Dashboard.html` | `/dashboard/user`, `/dashboard/user/orders`, `/dashboard/user/payments`, `/dashboard/profile`, `/batches`; logout button must call `authClient.signOut()` then `/` |
| Operator dashboard | `#operator-top`, `#add-batch`, `#my-batches`, `#all-batches`, `#profile`, `#batch-orders` | `/dashboard/operator`, `/dashboard/operator/add-batch`, `/dashboard/operator/my-batches`, `/batches`, `/dashboard/profile`, `/dashboard/operator/my-batches/[id]` |
| Operator My Batches | `#batch-orders`, `../…AddBatchDesktop.html` | `/dashboard/operator/my-batches/[id]`, `/dashboard/operator/add-batch` |
| Admin dashboard | `#admin-top`, `#profile`, `/dashboard/admin/crops` … | `/dashboard/admin`, `/dashboard/profile`, `/dashboard/admin/{crops,users,batches,transactions}` (some admin links are already correct) |
| My Profile (desktop) | 15 `.html` links (buyer/operator/admin mockup paths) | Role-aware links in the shared dashboard shell |
| Payment result pages | `../…BuyerOrdersDesktop.html`, `../…BuyerDashboardDesktop.html`, `BatchDetailDesktop.html`, `#how-it-works` | `/dashboard/user/orders`, `/dashboard/user`, `/batches/[id]`, `/batches`, `/about`, `/ai-assistant`; "Continue/Try Payment Again" must call the real checkout API |
| All public pages | `#facebook`, `#instagram`, `#x` | Real social URLs or non-link icons (D9) |
| State boards | `../screens/krishihaat-*-desktop/*.html` | Reference only — state boards are not routes |

### 2.4 Access-control rules to enforce (server-authoritative, UI only reflects)

- Logged-out user on a protected route → redirect to `/login?returnTo=<encoded internal path>`; after login return to `returnTo` only if it is a same-origin relative path (open-redirect protection).
- Wrong role on a dashboard route → redirect to own dashboard (or a Forbidden view); never render another role's shell/data.
- Verified-only operator actions (Add Batch, Edit, status changes, delete, batch orders) hidden/disabled when `isVerified === false`, with the verification message. Spec wording: *"Your account is waiting for admin verification. You can create batches after you are verified."* Stitch export wording differs slightly — prefer spec copy on gate/disabled states or align with user decision (the state board says *"Operator Verification Pending — Batch creation becomes available after Admin verification…"*).
- Batch page order button: logged-out → "Sign in to Pre-order" (goes to login with return-to); operator/admin → disabled action with "Only buyers can place orders."; sold out / past harvest / cancelled → disabled with state-specific message.
- Authenticated user visiting `/login` or `/register` → own dashboard.
- `isVerified` and `role` come from the authoritative session (BetterAuth session + JWT claims), never from client-side state alone.

---

## 3. Desktop / Mobile Export Mapping

### 3.1 Pair-by-pair differences

| Screen | Desktop export (1440) | Mobile export (390) | Key differences to account for |
|---|---|---|---|
| Homepage | Full sticky navbar + hero + 6-card grid + how-it-works + story + footer | Compact header + hamburger drawer (`#mobile-menu-toggle`) + stacked hero + cards + collapsible footer | Desktop has Live/Loading/Empty state switcher (review-only). Mobile shows same sections stacked; drawer must lock scroll and close on route change |
| About | 2-col editorial sections | Single column | Same sections; illustrations stacked |
| Harvest Batches | Sticky filter bar, searchable district popover, 9-card grid (3 cols), pagination numbers | Search + filter button opening bottom sheet, active chips, cards stacked (3 visible in mockup), "Page 1 of 3" | Desktop fixed `w-[1280px]`; mobile sticky filter trigger. Mobile sheet must contain all filters (category, district search, sort) |
| Batch Details | Breadcrumb, 2-col (gallery/info + sidebar panels), related harvests, right-side pre-order drawer | Compact header, single column, sticky bottom price bar, bottom-sheet pre-order (full height) | Mobile export omits the "Verified" badge near farm name and sample district select has fewer options — build parity from desktop + data. Gallery thumbs in export use broken `../../images/*.jpg` paths |
| 404 | Editorial SVG illustration, 3 actions, helpful links, footer | Same, stacked, no social links in footer | Use one responsive `NotFoundView` |
| AI Assistant | Two-column: info/how-I-can-help panel + chat card + discovery cards | Sticky composer at bottom, collapsible info panel | Same suggested prompts + state machine; no persistence required by spec |
| Login | Split layout: 48% visual photo panel (shared `image_1` with Forgot Password) + 52% form; "Back to KrishiHaat" | Compact brand header (no photo) + form | Google button conditional on `GOOGLE_CLIENT_ID/SECRET` presence; no forgot-password link on either |
| Register | Split visual panel + form | Brand header + form (inputs lack `required` attribute in export) | Same fields; no role selector on either; terms links placeholder |
| Forgot Password | Visual panel + form | No image, centered card | Generic confirmation state identical |
| Reset Password | Visual panel + form | Centered card | Guideline checklist + success/expired states on both |
| Buyer Overview | Fixed 260px sidebar + top bar + 4 KPI cards + quick actions + 2 tables/cards | Drawer sidebar + 2-col KPI grid + stacked lists | Table becomes stacked cards on mobile |
| Buyer My Orders | Table 9 rows + details drawer | Cards + filter bottom sheet + details bottom sheet | Filter controls move into sheet; keep all filters |
| Buyer Payments | Table + details drawer | Compact summary strip + cards + bottom sheets | Keep all filters + details |
| Operator Overview | Sidebar + 4 KPI cards + performance progress card + 2 tables | Drawer + 2-col cards + stacked lists | Same data |
| Operator My Batches | Table + action popover + edit drawer | Cards + action bottom sheet + edit drawer/sheet | Desktop action popover has 6 actions; mobile bottom sheet shows 4 sample actions (must include all allowed actions) |
| Add New Harvest Batch | 2-col: form + live "Batch Summary Preview" sticky panel | Single column, slim form | Mobile export shows district as plain text input, crop select with only 3 sample options; **unify as searchable 64-district input + API-driven crops**; preview panel must remain reachable on mobile (summary card or collapsible) |
| Operator Batch Orders | Sidebar + batch panel + quantity breakdown + 4 summary cards + filters + table + drawer | Compact batch panel + 2×2 cards + search + stacked cards + detail bottom sheet | Desktop summary shows revenue `৳56,832` while sample rows compute differently (fabricated sample — see 8.4) |
| Admin Overview | Sidebar + KPI row + Recharts-style SVG chart + 4 quick action cards + status card + activity list | Drawer + 2-col KPI grid + chart + stacked quick actions + activity cards | Chart must be built with a real chart library (Recharts planned) and must not overflow 375px |
| Admin Manage Crops | Table + Add/Edit modal + deactivate/delete-blocked modals | Cards + action sheet + full-screen add/edit sheet | Modal/sheet parity for validation + delete-blocked flows |
| Admin Manage Users | Table + details drawer + verify confirm modal | Stacked user cards + action sheet | Drawer/sheet parity; mobile shows `Verification: Not Applicable` for buyers — replicate |
| Admin All Harvest Batches | Table + read-only details drawer | 2-col summary + cards + filter sheet + detail sheet | Read-only; remove skeleton preview button |
| Admin Transactions | Table + 3 search inputs + status/method/currency/date/sort filters + details drawer | Cards + filter sheet (only status, currency, search — **fewer filters**) + detail sheet | Build full filter parity on mobile |
| Payment Success | Full public header with avatar, hero, order + payment cards, horizontal timeline | Compact hero, stacked cards, vertical timeline, full-width actions | Remove review state switcher |
| Payment Cancelled | 5 state variants via switcher | Compressed, same content, no state switcher JS | States come from API, not user toggle |
| Payment Failed | 4 state variants via switcher (folder names without `_1440px`/`_390px`) | Compressed | Same |
| My Profile | Sidebar + header + 2/3 form + 1/3 account card; role preview switcher (review-only) | Identity card + single-column form (no farm-name field sample, no file input — only "Change Photo" button) + simplified account card | Add real file input path for mobile; keep operator farm-name field on mobile (spec requirement) |

### 3.2 Responsive targets

- Mobile: 375–390px, single column, 20px page padding, ≥44px touch targets.
- Tablet: 768px (not explicitly mocked; design must be inferred from tokens — 2-col grids, drawer nav / collapsible sidebar).
- Desktop: 1280–1440px, centered max-width 1280px, section rhythm 64–96px.
- Breakpoints should follow Tailwind defaults (`sm 640 / md 768 / lg 1024 / xl 1280`), with the dashboard sidebar switching to a drawer below `lg`.

### 3.3 Image usage per screen (from export)

| Screen | Images in desktop/mobile export |
|---|---|
| Homepage | 8 (hero, 6 batch cards, story) |
| About | 3 |
| Harvest Batches | 10 desktop / mobile thumbnails |
| Batch Details | 8 (gallery ×3 + related harvest cards) |
| AI Assistant | 3 discovery images |
| Login / Register / Forgot / Reset | 1 visual-panel image each (desktop only; shared photos) |
| Buyer / Operator / Admin dashboards | avatars/crop thumbnails in tables; mostly 1–2 hero/banner images |
| Payment result pages | 1 (hero/order image) |
| My Profile | avatar initials (no photo in default state) |

All are mockup-only until mapped to real data fields (`Batch.image`, `Crop.image`, `User.image`) with a local placeholder for missing images.

### 3.4 External resources in exports (must not ship as-is)

- `cdn.tailwindcss.com` script in every file (play CDN — production must use the local Tailwind 4 build).
- Google Fonts `<link>` calls in every file → replace with `next/font` (`src/lib/fonts.ts` already defines the three families).
- Material Symbols Outlined font used for every icon → decide icon strategy: keep Material Symbols via `next/font` or self-host, or add an icon library (e.g. `lucide-react` — not installed). Also implement accessible labels for icon-only buttons.
- `lh3.googleusercontent.com` sample URLs inside JS data arrays (fabricated).

### 3.5 Review-only controls to remove in production

| Export file(s) | Control |
|---|---|
| `krishihaat_desktop_homepage_1440px`, `krishihaat_harvest_batches_desktop_1440px` | Live / Loading / Empty state switcher |
| `krishihaat_harvest_batches_desktop_1440px` | state switcher attributes |
| `krishihaat_batch_details_pre_order_desktop_1440px` | 7-state switcher (`data-batch-state`) |
| `krishihaat_mobile_homepage_390px` | mobile state switcher (`data-m-state`) |
| `krishihaat_payment_success_order_confirmation_desktop_1440px` (+ mobile), `krishihaat_payment_cancelled_desktop_1440px` | payment state switcher |
| `krishihaat_payment_failed_desktop` | payment state switcher |
| `krishihaat_shared_my_profile_desktop_1440px` | "Preview Shared Profile by Authenticated Role" buttons |
| `krishihaat_admin_all_harvest_batches_desktop_1440px`, `krishihaat_admin_transactions_desktop_1440px` | "Preview Loading Skeleton" button |
| `krishihaat_admin_manage_users_desktop_1440px` | review toggle flagged in scan (verify during build that only real filters ship) |

---

## 4. Interaction-State Mapping

All 23 state boards are static HTML boards showing how a screen should look in non-happy states. In the real app each state is derived from request/auth state, not from a toggle.

| # | State export folder | Maps to screen / route | States represented (must be implemented) |
|---|---|---|---|
| 1 | `forgot_reset_password_states` | `/forgot-password`, `/reset-password` | Forgot: generic "Check your inbox" confirmation (email masked/generic), validation + request failure banner with Retry. Reset: success ("Password reset successful" + Go to Login), expired token ("This reset link has expired", 30 min, Request a New Link) |
| 2 | `krishihaat_interaction_states` | Global public UI kit (homepage, `/batches`) | Navigation hover, primary/secondary button hover, harvest card hover (lift + shadow), loading card skeleton, empty harvest state, mobile navigation open (390px) |
| 3 | `krishihaat_listing_interaction_states` | `/batches` | Search focus, active filter chips, dropdown/popover open, district popover, sold-out card treatment (grayscale/disabled), loading skeleton grid, empty state, pagination second page ("Showing 10–18 of 24"), mobile filter bottom sheet |
| 4 | `krishihaat_batch_detail_states_pre_order_drawer` | `/batches/[id]` | Open for Pre-order; Low Stock (18 kg left); Sold Out (0 kg available, pre-order disabled); Past Harvest Date (Ordering Closed); Cancelled Batch; Logged-out ("Sign in to Pre-order" → login with return-to); Operator/Admin ("Only buyers can place orders." Ordering Restricted). Plus drawer states: buyer form validation, quantity min/available bounds, summary recalculation, submit loading, server error |
| 5 | `krishihaat_ai_assistant_interaction_states` | `/ai-assistant` | Initial welcome + suggested prompts; user message sent + AI typing indicator; AI response with in-app links; error "Something went wrong. Please try again." + Retry (conversation preserved); busy/quota "Assistant Temporarily Busy"; New Chat reset |
| 6 | `krishihaat_login_interaction_validation_states` | `/login` | Empty submit/required errors; invalid email; credential error "Invalid email or password…"; submitting ("Signing In…", disabled); password visibility toggle; success ("Signed in successfully. Redirecting…") |
| 7 | `krishihaat_registration_interaction_validation_states` | `/register` | Required fields; invalid email; password strength Weak/Medium/Strong; confirm mismatch; terms unchecked; existing-account error; submitting ("Creating Account…"); confirmation ("Account created. Please check your email inbox for a verification link before signing in.") — depends on D6 |
| 8 | `krishihaat_buyer_dashboard_empty_loading_states` | `/dashboard/user` | First-time buyer (no orders) with Explore Harvests CTA; no upcoming harvests; loading KPI/table/card skeletons; error "Unable to load dashboard data" + Retry |
| 9 | `krishihaat_buyer_orders_empty_error_states` | `/dashboard/user/orders` | No orders yet; no results for filters (with Clear Filters); loading skeleton; API error + Retry |
| 10 | `krishihaat_buyer_payment_history_states` | `/dashboard/user/payments` | No payments yet; no filter matches; pending payment awaiting verified Stripe confirmation; loading skeleton; API error + Retry |
| 11 | `krishihaat_operator_dashboard_verification_empty_states` | `/dashboard/operator` | Verification Pending gate; Verification Not Approved + Contact Support (**not representable by current `User` model — decision D12**); verified operator with no batches ("No harvest batches yet" + Add Your First Batch); no pre-orders yet; loading; error + Retry |
| 12 | `krishihaat_my_batches_confirmations_empty_states` | `/dashboard/operator/my-batches` | Delete confirm modal (available only when Open & 0 sold; "Delete Permanently"); Cancel batch modal (warns paid orders move to Refund Pending); Mark Dispatched modal; Mark Delivered modal; empty state; verification-pending disabled actions; load error + Retry |
| 13 | `krishihaat_add_batch_validation_verification_states` | `/dashboard/operator/add-batch` | Unverified operator gate panel; per-field validation (crop required, title, description, image missing/invalid, district, future harvest date, positive total qty/price, min order > 0 and ≤ total); server error banner incl. duplicate-batch conflict; submit loading/disabled; success banner + View Created Batch |
| 14 | `krishihaat_batch_orders_empty_error_access_states` | `/dashboard/operator/my-batches/[id]` | No orders for batch yet; no matching orders for filters; loading skeleton; load error + Retry; "Batch not found or access denied" + Back to My Batches |
| 15 | `krishihaat_admin_dashboard_loading_empty_error_states` | `/dashboard/admin` | Loading KPI + chart skeletons; all operators verified notice; empty monthly chart ("No order data for this period"); no recent activity; API error "Unable to load platform analytics" + Retry; "Total Revenue Unavailable — aggregation service unavailable; placeholder zeros are not shown." |
| 16 | `krishihaat_admin_manage_crops_modals_states` | `/dashboard/admin/crops` | Add/Edit modal validation (duplicate crop name, image upload failure JPG/PNG ≤ 5 MB); Deactivate Crop confirm modal; Delete blocked modal ("associated with N harvest batches" + Deactivate instead); no crops yet; no search results; loading skeleton; load error + Retry |
| 17 | `krishihaat_admin_manage_users_verification_error_states` | `/dashboard/admin/users` | No users yet; no operators awaiting verification; no filter matches; loading skeleton; verification update in progress → failure + Retry; "User directory unavailable" + Retry |
| 18 | `krishihaat_admin_all_batches_empty_loading_error_states` | `/dashboard/admin/batches` | No batches published yet; no matching batches; loading table skeleton; batch detail loading drawer; "Batch unavailable" (not found / no permission); load error + Retry |
| 19 | `krishihaat_admin_transactions_ui_states` | `/dashboard/admin/transactions` | No transactions yet; no matches; payment status badge variants (all 6) + "Reference Unavailable: Payment Intent not yet assigned (Checkout Pending/Cancelled)"; loading summary + table; load error + Retry |
| 20 | `krishihaat_payment_success_loading_error_states` | `/payment/success` | Initial loading skeleton; "Confirmation Taking Longer Than Usual" + Refresh Payment Status; "Missing Payment Reference" + View My Orders; "Order Unavailable" (not found / no permission); "Payment Details Temporarily Unavailable" + Retry. Screen-level variants: Confirmed, Processing, Refund Pending, Failed, Cancelled |
| 21 | `krishihaat_payment_cancelled_loading_error_states` | `/payment/cancel` | Initial checking skeleton; refreshing; "Invalid or Missing Session Reference"; "Order Not Found"; "Unauthorized Access" (owner only); "Payment Information Unavailable"; "Unable to Verify Payment Status" + Retry. Screen-level variants: Checkout Cancelled, Session Expired, Still Processing, Succeeded Instead, Refund Pending |
| 22 | `krishihaat_payment_failed_states` | `/payment/fail` | Initial status-checking skeleton; "Checking Latest Payment Status…"; "Missing Session Reference"; "Order Unavailable" (not found / restricted to owner); "Payment Information Temporarily Unavailable" + Retry. Screen-level variants: Confirmed Failed, Checkout Expired, Still Processing, Refund Pending |
| 23 | `krishihaat_profile_upload_validation_error_states` | `/dashboard/profile` | Photo upload states (default initials, "Uploading new photo…", "Upload failed — Invalid file type or size"); field validation (name required, BD phone, farm/group name required for operators); save states (success toast, unsaved-changes discard prompt, "Saving…", no-changes disabled Save); server error "Unable to Save Profile Changes" + Retry Save |

### 4.1 Cross-cutting state requirements derived from the boards

- **Toasts** for every mutation success/failure (no `alert()`); inline error banners for form-level failures with Retry where shown.
- **Skeletons** per surface (cards, tables, rows, chart), not spinners-only.
- **Empty vs no-results** distinction everywhere with Clear Filters action.
- **Confirmation modals** for delete/cancel/dispatch/deliver/verify/unverify/deactivate with the exact warnings; focus trap, Escape close, scroll lock, aria attributes.
- **Drawers/bottom sheets** shared primitive with desktop right-side drawer and mobile bottom sheet behavior.
- **Unsaved-changes guard** on profile and batch forms.
- **Status badge systems** must be centralized (order, payment, batch, verification) — see Section 8.2 for label mapping.

---

## 5. Design-System Tokens

Source: `docs/Krisihat_UI/krishihaat_design_system.md` (complete) cross-checked with the inline Tailwind configs in the `code.html` exports.

### 5.1 Colour palette

Brand palette:

| Token | Hex | Intended use (from md) |
|---|---|---|
| `deep-forest-green` | `#234B35` | Primary brand, primary CTAs, active nav indicators, editorial bands |
| `natural-green` | `#527B45` | Secondary brand green, availability badges, verified-farmer indicators, subtle hovers |
| `warm-cream` | `#F7F5ED` | Primary page background |
| `soft-white` | `#FFFFFF` | Elevated cards, sticky navigation bar |
| `earth-brown` | `#A86F43` | Seasonal highlights, step connectors, provenance tags |
| `primary-text` | `#252B25` | Primary text |
| `muted-text` | `#777D72` | Muted text |
| `success` | `#2E6F40` | Success |
| `warning` | `#98653D` | Warning |
| `error` | `#BA1A1A` | Error |

Light-scheme semantic tokens (class names in exports use the `light-*` prefix, e.g. `bg-light-surface`, `text-light-on-surface`, `border-light-outline-variant`):

| Token | Hex | Token | Hex |
|---|---|---|---|
| `primary` | `#234B35` | `on-primary` | `#FFFFFF` |
| `primary-container` | `#DCE9DF` | `on-primary-container` | `#163322` |
| `secondary` | `#527B45` | `on-secondary` | `#FFFFFF` |
| `secondary-container` | `#EBF3EA` | `on-secondary-container` | `#234B35` |
| `tertiary` | `#865229` | `on-tertiary` | `#FFFFFF` |
| `tertiary-container` | `#F7EAE0` | `on-tertiary-container` | `#4E2601` |
| `background` / `surface` | `#F7F5ED` | `on-background` / `on-surface` | `#252B25` |
| `surface-container-lowest` | `#FFFFFF` | `surface-container-low` | `#F3F1E9` |
| `surface-container` | `#EAE8E0` | `surface-container-high` | `#E4E3DB` |
| `on-surface-variant` | `#52584E` | `outline` | `#777D72` |
| `outline-variant` | `#D9D6CA` | | |

Exports also reference error-container / on-error-container style states implicitly through the `error` colour and `success`/`warning` tokens; the md only defines the values above — do not invent additional hex values.

### 5.2 Typography

| Style | Family | Size / line-height | Weight | Tracking |
|---|---|---|---|---|
| `display-lg` | Crimson Pro | 56 / 62 | 600 | −0.75px |
| `display-lg-mobile` | Crimson Pro | 36 / 42 | 600 | −0.5px |
| `headline-lg` | Crimson Pro | 40 / 48 | 600 | −0.5px |
| `headline-lg-mobile` | Crimson Pro | 30 / 36 | 600 | −0.25px |
| `headline-md` | Crimson Pro | 28 / 34 | 600 | −0.25px |
| `headline-sm` | Crimson Pro | 22 / 28 | 600 | 0 |
| `title-lg` | PT Sans | 18 / 26 | 700 | — |
| `title-md` | PT Sans | 16 / 24 | 700 | — |
| `body-lg` | PT Sans | 18 / 28 | 400 | — |
| `body-md` | PT Sans | 16 / 24 | 400 | — |
| `body-sm` | PT Sans | 14 / 20 | 400 | — |
| `label-lg` | PT Sans | 15 / 20 | 700 | 0.1px |
| `label-md` | PT Sans | 13 / 18 | 700 | 0.2px |
| `label-sm` | PT Sans | 12 / 16 | 700 | 0.6px |
| `mono-sm` | Spline Sans Mono | 12 / 16 | 500 | 0.2px |

Tailwind family mapping in exports: `display` / `headline` → Crimson Pro; `title` / `body` / `label` → PT Sans; `mono` → Spline Sans Mono. Export classes look like `font-headline text-headline-lg`, `font-body text-body-sm`, `font-label text-label-md`, `font-mono text-mono-sm`.

`client/src/lib/fonts.ts` already defines `crimsonPro` (400, 600), `ptSans` (400, 700), `splineSansMono` (500) with variables `--font-crimson-pro`, `--font-pt-sans`, `--font-spline-sans-mono` and exports a `fonts` array — it can be wired directly into `layout.tsx` and mapped in `@theme`.

### 5.3 Spacing, layout, radius, elevation, motion

- **Spacing tokens:** `gutter-xs 4`, `gutter-sm 8`, `gutter-md 16`, `gutter-lg 24`, `gutter-xl 32`, `section-sm 48`, `section-lg 80`, `page-margin 20`. Desktop content max-width 1280px inside 1440px, section rhythm 64–96px; mobile 390px single column with 20px padding and 44px+ touch targets.
- **Radius:** `sm 6px`, `DEFAULT 8px`, `md 12px`, `lg 16px`, `xl 20px`, `full 9999px`.
- **Elevation:** tonal contrast first, 1px `#D9D6CA` borders, hover shadow `0 8px 24px rgba(35,75,53,0.08)`, **no glassmorphism**.
- **Motion:** state change `150ms ease-out`; surface enter `240ms cubic-bezier(0.2,0,0,1)`; hover lift 2px. Hero + batch-card reveal animation is required by the spec (Motion/Framer Motion planned; respect `prefers-reduced-motion`).
- **Voice & formatting:** sentence case for descriptions, title case for crops/headings; currency as `৳` + amount with `/ kg` where relevant; tabular numerals for prices and data tables (`font-variant-numeric: tabular-nums`); uppercase small labels with letter spacing for eyebrows/badges.
- **Icons:** Material Symbols Outlined in exports (e.g., `eco`, `local_shipping`, `verified`, `lock`, `error`, `check_circle`). Strategy to be decided (self-hosted variable font vs icon library).

### 5.4 Component inventory implied by the exports

The md references sticker sheets at `@components/badge.html`, `button.html`, `card.html`, `skeleton.html`, `typography.html` under a `components/` folder — **that folder does not exist in the export**. The same components appear inline in pages via `data-component-id`. Observed component IDs and UI patterns to build as reusable primitives (`src/components/ui`, `src/components/shared`, `src/components/layout`):

| Component | Evidence / variants observed |
|---|---|
| Button | `button-primary`, `button-secondary`, `button-icon`, `button-with-icon`, `button-tertiary`/text links, danger/confirm buttons, disabled + loading states; sizes sm/md/lg |
| Badge | `badge-numeric`, `badge-dot`, status badges (order, payment, batch, verification, role), category chips |
| Card | `card-action`, `card-elevated`, `card-interactive`, `card-interactive-2`, KPI/stat card, harvest card, form card, chart card |
| Form controls | Text input, email, password + visibility toggle, phone, number, date, textarea, search input with icon, native-style select (styled), custom searchable district combobox/popover, checkbox (terms/remember), password strength meter, file/image upload dropzone with preview, error text + `aria-invalid` |
| Modal | Centered confirm modal (destructive variant: Delete Permanently; warning variant: Cancel Batch; neutral: Mark Dispatched/Delivered, Verify Operator), Add/Edit Crop modal, focus trap + Escape + scroll lock |
| Drawer / Sheet | Desktop right-side drawer + mobile bottom sheet for: pre-order, order details, payment details, batch details, batch edit, filters, user details, transaction details, batch action menu |
| Toast | Success/error/info toasts (Sonner planned) |
| Skeleton | `skeleton-text`, `skeleton-card`, table-row skeletons, chart skeleton |
| Empty state | Icon + heading + supporting copy + CTA (explore harvests, add batch, add crop, clear filters) |
| Table | Desktop data table with sortable headers (sort is a select in exports), row actions, pagination footer; converts to card list on mobile |
| Pagination | Numbered pages + prev/next + "Showing X–Y of N" + mobile "Page 1 of 3" |
| Tabs / Segmented | Chart range select (6/12 months), status filters |
| Avatar | Initials avatar (e.g., "TH", "FY") + optional photo, role badge |
| Dashboard shell | Collapsible/fixed sidebar (role-specific nav, active state, pending badge), top bar (title/breadcrumb, notification bell, avatar dropdown with name/role/logout, back-to-home link), mobile drawer |
| Public shell | Sticky navbar (logo, 4 nav links, auth actions or avatar menu), mobile hamburger drawer, footer (logo, tagline, quick links, categories, contact, social, copyright) |
| Payment result components | Status hero, order summary card, payment summary card, horizontal/vertical progress timeline, info panels |
| Chart | "Orders Over Time" bar chart with axis + tooltip (hand-coded SVG in export; build with Recharts) |
| Stepper/Trust items | "How KrishiHaat Works" 4 steps, trust strip items, "Built Around Trust" cards |

### 5.5 What exists in the client today vs what must be added

| Item | Current | Required |
|---|---|---|
| `globals.css` | Tailwind import + `--background`/`--foreground` + `.sr-only` | Map all colour/typography/spacing/radius/shadow tokens through Tailwind 4 `@theme` (or CSS variables + `@theme inline`), base body styles, focus-visible ring, tabular numerals utility, reduced-motion support |
| `layout.tsx` | No CSS import, no fonts, bare `<main>` | Import `globals.css`, apply `fonts`, `<html lang="en">`, providers (toast/session), skip-link, metadata template |
| `fonts.ts` | Ready | Wire into layout |
| Components | Empty folders | Build the primitives above |

---

## 6. Existing Reusable Infrastructure

### 6.1 Client — reuse as-is

| File | What it provides | UI relevance |
|---|---|---|
| `src/lib/fonts.ts` | Crimson Pro, PT Sans, Spline Sans Mono variables + `fonts` array | Direct match with Stitch typography |
| `src/lib/env.ts` | `clientEnv.apiUrl`, `stripePublishableKey` | Base URL for API client |
| `src/lib/auth-client.ts` | `authClient` (`createAuthClient` with `baseURL: window.location.origin`, `inferAdditionalFields<typeof auth>()`, `jwtClient()`) | Session, sign-in/up/out, profile update; currently unused by any UI |
| `src/lib/auth-token.ts` | `getAccessToken()` via `authClient.token()`, in-memory only, typed error | Bearer token provider for `api-client` |
| `src/lib/api-client.ts` | `ApiRequestError`, `createProtectedApiClient`, `protectedApiRequest<T>`, `createPublicApiClient`, `publicApiRequest<T>`, path validation, JSON/FormData, typed error parsing | Every data fetch in the app should go through this; per-feature typed service modules in `src/features/*/api` or `src/lib/api` |
| `src/lib/auth-validation.ts` | Password rules (6–128, upper+lower), `BANGLADESH_DISTRICTS` (64), email/BD phone regex, `validateRegistrationProfile/Input`, `validateProfileUpdate`, typed errors | Reuse in register/profile forms; policy mismatch decisions D2/D4 |
| `src/lib/auth-policy.ts` | Server-side registration/update policy helpers (`applyUserCreatePolicy`, `applyUserUpdatePolicy`, `buildSanitizedSignupBody`) | Used by BetterAuth hooks; not UI |
| `src/lib/auth.ts` | BetterAuth server config: MongoDB adapter (`users` collection), email+password, Google when configured, additional fields (`role`, `phone`, `district`, `address`, `farmName`, `isVerified`), before-hook blocking role/`isVerified` updates, JWT EdDSA plugin | Session shape available to UI: `user.name/email/role/phone/district/address/farmName/isVerified/image`; **no `emailVerification`, no `sendResetPassword`, `autoSignIn: true`** |
| `src/lib/auth-config.ts`, `server-env.ts`, `src/config/mongodb.ts` | Auth env validation, base paths, JWKS URL, Mongo singleton | No UI change |
| `src/app/api/auth/[...all]/route.ts` | BetterAuth handler | Already mounted |
| Tests (`tests/unit/*`, `tests/integration/auth.integration.test.ts`) | 37 unit tests guarding api-client, auth config/policy/validation | Must keep passing if auth libs are extended |

### 6.2 Client — missing and needed before/during UI phases

- Session provider / `useSession` hook (BetterAuth React client) and a client-side auth context (`src/providers`).
- Route protection for `/dashboard/*` (Next.js 16 `proxy.ts`/middleware or per-layout server guard reading the session) + role-based layouts for `user`, `operator`, `admin`.
- `returnTo` handling after login; role-based landing redirect; sign-out flow.
- Toast provider (Sonner or equivalent) and a confirm-dialog primitive.
- Feature API modules + shared TypeScript types mirroring **real** server contracts once defined (`src/types`).
- Data-fetching approach consistent with `cacheComponents: true` (server components for public pages where possible; client fetch for dashboards with polling on payment pages).

### 6.3 Server — reuse as-is (read-only in this audit)

| Item | What it provides | UI impact |
|---|---|---|
| `GET /health`, `GET /health/ready` | Liveness/readiness | Not used by UI |
| `verifyToken` | JWKS-verified JWT, reloads DB user, sets `req.user = {_id,email,name,role,isVerified}` | Bearer token from `getAccessToken()` will be accepted |
| `role.ts`, `requireVerifiedOperator` | `verifyUser`, `verifyOperator`, `verifyAdmin`; 403 with `OPERATOR_NOT_VERIFIED` | UI must map 401 → session expired/login redirect; 403 → Forbidden state / role redirect; `OPERATOR_NOT_VERIFIED` → verification gate |
| `errorHandler`, `notFound`, `AppError`, `validation.ts`, `authorization.ts` | `{success:false,message}` (+ `stack` in dev 5xx), 404 message, ownership helpers | Error display uses `ApiRequestError.message`; no structured `code` except messages — contracts should add stable codes |
| Models & enums (`src/types/enums.ts`) | Collections, fields, statuses | Source of truth for display-status derivation (Section 8.2) |
| `initIndexes.ts` | Non-destructive index creation | No UI impact |
| Server env schema | Already declares `STRIPE_*`, `GEMINI_API_KEY` | No values present; Stripe SDK/Gemini SDK not installed |

### 6.4 Server — absent (blocks UI data)

All feature routers/controllers/services (users, crops, batches, orders, payments, ai), Stripe Checkout session creation, webhook route (must be mounted with raw body before `express.json`), payment status lookup, upload handling, admin/operator aggregations, Gemini integration, seed script.

---

## 7. Backend / API Dependencies

### 7.1 Legend

- **Spec'd** = endpoint name appears in `docs/assignment-requirements.md` §24 middleware table or §17/§13 examples.
- **Contract undefined** = endpoint is required by a screen but neither its exact path, query parameters, nor response JSON shape is specified anywhere in the repo — **must be agreed before building those screens; do not invent**.
- **Status on server:** all rows are **NOT IMPLEMENTED** (only `/health` exists).

### 7.2 Public pages

| Screen(s) | Data needed | Endpoint (spec) | Middleware (spec) | Contract status |
|---|---|---|---|---|
| Navbar (all pages) | Session user (name, role, isVerified, image) | BetterAuth session (`GET /api/auth/get-session` via `authClient`) | Session cookie | Available via BetterAuth config; needs client provider |
| Homepage "What's Fresh This Season" | 6 fresh batches | `GET /api/batches?limit=6&sort=…` (spec pattern `{batches,total,page,totalPages}`, default limit 9) | Public | Path spec'd; exact sort value for "featured/fresh" and homepage limit not spec'd |
| Homepage/footer | Categories list | `GET /api/crops` or fixed enum | Public | `GET /api/crops` spec'd (response shape not written in spec; fields known from model) |
| Harvest Batches `/batches` | Paginated filtered batches | `GET /api/batches?search=&category=&district=&sort=price-asc|price-desc|harvest-asc&page=&limit=9` | Public | Spec'd (Challenge 1; example `sort=price-asc`; sort tokens for other options need confirmation) |
| Harvest Batches | Category options | Fixed enum from spec (6 categories) | — | Known |
| Batch Details `/batches/[id]` | Batch, availability, harvest/order-closing dates, operator/farm info | `GET /api/batches/:id` | Public | Path spec'd; `Order Closing` date has no model field (must be derived or omitted — **decision**); farm story text ("18 family-run orchards", "About This Harvest" body) has no model field beyond `description`; "Verified" farm badge maps to operator `isVerified` (batch stores only `operatorName/operatorEmail/farmName`, no `isVerified` — contract must expose it) |
| Batch Details | Related harvests (3) | `GET /api/batches?category=…&limit=3` or `GET /api/batches/:id/related` | Public | **Contract undefined** |
| Batch Details | Thumbnails/gallery | `Batch.image` (single `image` field) | — | Gallery of 3 images has no model support; show single image |
| AI Assistant `/ai-assistant` | Chat completion with system instruction; suggested prompts are static UI copy | `POST /api/ai/chat` (spec says "for example `POST /api/ai/...`") | `verifyToken`, `verifyUser` (buyer features) | **Contract undefined**: path, request `{message, history?}`, response shape, error codes, rate-limit response (429 + format), length limits, conversation retention (not persisted per spec) |
| 404 / About / footer | Static copy only | — | — | No API |

### 7.3 Auth screens

| Screen(s) | BetterAuth endpoint | Configured today? | Gaps |
|---|---|---|---|
| Register | `POST /api/auth/sign-up/email` (existing policy hook sanitizes role/farmName, forces `isVerified:false`) | Email+password enabled, `autoSignIn: true` | No email verification; export says "check your email inbox for a verification link before signing in" (**D6**); no role/farm field in UI (**D3**); password policy mismatch (**D4**) |
| Login | `POST /api/auth/sign-in/email`, `POST /api/auth/sign-in/social` (Google when configured) | Enabled | Remember-me behavior, role redirect, `returnTo` handling to build in UI |
| Forgot Password | `POST /api/auth/request-password-reset` | **Not configured** (`sendResetPassword` absent; no email transport/env variable exists anywhere) | **D2** — needs reset-email hook + delivery method (SMTP/Resend/etc.) or a decision for non-production behavior |
| Reset Password | `POST /api/auth/reset-password` (token in URL) | **Not configured** | Same as above |
| Session | `authClient.useSession()` | Client exists, no provider | Session expiry/401 handling: `getAccessToken()` failure → redirect to login preserving returnTo |

### 7.4 Buyer screens

| Screen(s) | Data / action | Endpoint | Middleware (spec) | Contract status |
|---|---|---|---|---|
| Dashboard `/dashboard/user` | Summary counts (total/active/completed orders, total spent), recent orders (4), upcoming harvests (3 cards) | Derived from `GET /api/orders/my` + `GET /api/payments/my` (or a dashboard aggregate endpoint) | `verifyToken`, `verifyUser` | Endpoints spec'd; aggregate/dashboard shortcut **not spec'd** — client can derive from lists only if lists return everything (pagination not spec'd for `/orders/my`); **contract undefined** |
| My Orders `/dashboard/user/orders` | List + search by order id/crop, status/date filters, sort, pagination 9/page, order details (incl. payment status, payment reference, expected harvest, progress timeline) | `GET /api/orders/my` | `verifyToken`, `verifyUser` | Path spec'd; query params, sort tokens, pagination shape, "Completed" = `delivered` mapping, human-readable order number (none in model), payment reference/`paymentMethodType` (must join Payment) — **contract undefined** |
| Payment History `/dashboard/user/payments` | List + search by payment/order id, status filter (All/Pending/Successful/Failed/Cancelled/Refunded), date filter, sort, pagination, details drawer (Checkout Session ID, Payment Intent ID, refund info), summary cards | `GET /api/payments/my` | `verifyToken`, `verifyUser` | Path spec'd; query params/response shape, whether raw Stripe IDs are returned (sample shows `cs_live_…`, `pi_…`, `re_…`; real test-mode IDs differ), summary totals, "Method" (`paymentMethodType`) — **contract undefined** |
| My Profile `/dashboard/profile` | Read session user; update `name, phone, district, address, farmName` | `authClient.updateUser({...})` → `POST /api/auth/update-user` (policy-restricted fields) | BetterAuth session | Name/phone/district/address/farmName fields supported by `additionalFields` + `validateProfileUpdate`; `email` read-only (matches export); `createdAt` should be exposed in session for "Account Created"/"Member Since"; **photo upload not configured** (no writeable `image` input, no hosting/upload endpoint — **D2/E**) |

### 7.5 Operator screens

| Screen(s) | Data / action | Endpoint | Middleware (spec) | Contract status |
|---|---|---|---|---|
| Overview `/dashboard/operator` | Total batches, active batches, total pre-orders, reserved kg, batch performance (total/reserved/remaining/percent), recent batches (5), recent pre-orders (4) | `GET /api/operator/stats` | `verifyToken`, `verifyOperator` | Path spec'd; **entire response shape undefined** (which statuses count as active, whether reserved includes pending payments per export note, recent lists shape) |
| My Batches `/dashboard/operator/my-batches` | Summary cards (total/open/sold kg/available kg), operator's batches list with search/status/crop/sort/pagination, sold quantity per batch, edit drawer data | No spec'd endpoint for operator's own batch list (spec only defines public `GET /api/batches`); likely `GET /api/batches?operator=me` or `GET /api/operator/batches` | `verifyToken`, `verifyOperator` | **Path + contract undefined** (must not rely on client-side filtering of the public list) |
| My Batches actions | Edit (title, description, district, harvestDate, totalKg, pricePerKg, minOrderKg, deliveryCharge) | `PATCH /api/batches/:id` | `verifyToken`, `verifyOperator` + verified + owner | Path spec'd; body allowlist, "totalKg cannot be lower than sold", `deliveryCharge`/image handling, optimistic-concurrency/conflict response — **contract undefined** |
| My Batches actions | Mark Dispatched / Mark Delivered / Cancel | `PATCH /api/batches/:id/status` | `verifyToken`, `verifyOperator` + owner (+ verified?) | Path spec'd; payload (target status), allowed transitions, cancel → paid orders to `refund_pending`, response — **contract undefined** |
| My Batches actions | Delete (only Open + 0 sold/orders) | `DELETE /api/batches/:id` | `verifyToken`, `verifyOperator` + owner | Path spec'd; conflict error response when sold > 0 — **contract undefined** |
| Add Batch `/dashboard/operator/add-batch` | Crop options | `GET /api/crops` (active only) | Public | Spec'd; needs `isActive` filter confirmed |
| Add Batch | Create batch with image upload | `POST /api/batches` | `verifyToken`, `verifyOperator` + verified + owner | Path spec'd; **multipart vs JSON+URL upload undefined**, no upload endpoint/hosting exists; duplicate-submission error shape undefined; `deliveryCharge` required by model but absent from form (**D5**) |
| Add Batch | Success banner "View Created Batch" | Response must return created batch id | — | Response shape `{batch}` vs `{data}` not spec'd — **contract undefined** |
| Batch Orders `/dashboard/operator/my-batches/[id]` | Batch info, quantity breakdown, summary cards (orders, active/excluded counts, kg sold/paid/pending, kg left, revenue from succeeded payments), filtered orders list with buyer/contact/delivery, order+payment statuses, details drawer | `GET /api/batches/:id/orders` (+ `GET /api/batches/:id` for header) | `verifyToken`, `verifyOperator` + owner | List path spec'd; query params, per-order payment fields (method, payment date, refund status), summary aggregates, 403/404 semantics — **contract undefined** |

### 7.6 Admin screens

| Screen(s) | Data / action | Endpoint | Middleware (spec) | Contract status |
|---|---|---|---|---|
| Overview `/dashboard/admin` | Total users, operators (+ awaiting verification), total batches, succeeded revenue; pending-verification banner count; "Orders Over Time" monthly series (6/12 months); platform status counts (awaiting verification, open, dispatched, delivered batches); recent activity feed (5 mixed events) | `GET /api/admin/stats` | `verifyToken`, `verifyAdmin` | Path spec'd; **response shape entirely undefined** (series granularity/timezone, revenue definition = succeeded payments only, whether "Revenue unavailable" is a distinct error state, activity feed item types/shape, aggregation failure semantics) |
| Manage Crops `/dashboard/admin/crops` | List with filters (search, category, season, status, sort), pagination, usage count per crop for delete-blocking | `GET /api/crops` (needs inactive crops for admin) | Public or admin | Public `GET /api/crops` spec'd; admin variant/query params + usage counts — **contract undefined** |
| Manage Crops | Create / Update (name, category, season, image, isActive) | `POST /api/crops`, `PATCH /api/crops/:id` | `verifyToken`, `verifyAdmin` | Paths spec'd; duplicate-name error, image upload, `description` field (model has it, form doesn't) — **contract undefined** |
| Manage Crops | Delete (blocked when referenced by batches) / Deactivate | `DELETE /api/crops/:id` (`PATCH /api/crops/:id` for `isActive`) | `verifyToken`, `verifyAdmin` | Paths spec'd; blocked-delete error + batch count — **contract undefined** |
| Manage Users `/dashboard/admin/users` | Summary counts (users/buyers/operators/pending), pending banner, list with search + role + verification + district + sort + pagination, user details (incl. farm name, district, phone, registered date) | `GET /api/admin/users` | `verifyToken`, `verifyAdmin` | Path spec'd; **query params + response shape undefined** |
| Manage Users | Verify / Unverify operator | `PATCH /api/admin/users/:id/verify` | `verifyToken`, `verifyAdmin` | Path spec'd; request body + response + error codes — **contract undefined** |
| All Batches `/dashboard/admin/batches` | Summary counts, list with search/filters (crop, operator, district, status, harvest date from/to, sort), pagination, read-only details (incl. operator info + sold/available/total + description + delivery charge + min order) | `GET /api/admin/batches` (+ detail) | `verifyToken`, `verifyAdmin` | Path spec'd; **filters/aggregates/response undefined**; no operator join fields defined for list/detail |
| Transactions `/dashboard/admin/transactions` | Summary cards (succeeded revenue by currency BDT/USD?, counts successful/pending/failed), list with search by Payment Intent/Session/Order ID, buyer name, operator name; filters status/method/currency/date/sort/pagination; details drawer (Stripe IDs, buyer, operator, order & crop, quantity, price, delivery, totals, refund info) | `GET /api/admin/payments` | `verifyToken`, `verifyAdmin` | Path spec'd; **query params/filters/aggregates/response undefined**; order/buyer/operator join fields undefined; `currency` enum only from Stripe config — USD sample likely fabricated (**D11**) |

### 7.7 Payment result pages (Stripe flow)

| Screen(s) | Data / action | Spec coverage | Contract status |
|---|---|---|---|
| Pre-order "Continue to Secure Payment" (from `/batches/[id]`) | Create order (pending) + Stripe Checkout Session; redirect browser to `session.url` | Spec: client calls `POST /api/orders`; server creates Checkout Session in one-time payment mode; success_url/cancel_url are client result pages; success_url may include `{CHECKOUT_SESSION_ID}` | **Checkout-session creation endpoint is not named in the spec** (e.g. `POST /api/orders` returning `{checkoutUrl}` or separate `POST /api/payments/checkout-session`); request/response/error shapes (sold out, quantity > available, min order, unverified/role, batch closed) undefined |
| `/payment/success` | Status lookup by session reference for: order summary, payment summary (status, BDT total, Stripe charged amount, currency, method, payment intent, confirmation date), progress timeline; polling/refresh | Spec: success URL "may include Stripe's `{CHECKOUT_SESSION_ID}` placeholder for status lookup"; webhook is authoritative | **Status lookup endpoint undefined** (name, query, auth, response incl. derived states Confirmed/Processing/Refund Pending/Failed/Cancelled) |
| `/payment/cancel` | Same lookup + "Continue to Payment"/retry decision when backend permits | Spec: `cancel_url` is a result page, never proof of payment | **Status lookup endpoint + retry-payment endpoint undefined** |
| `/payment/fail` | Same lookup + failure reason text + Try Payment Again | Spec mentions webhook events `payment_intent.payment_failed`, `async_payment_failed`, `checkout.session.expired` | **Same undefined**; failure reason text has no defined source field |
| Webhook (server, not UI) | Events `checkout.session.completed`, `async_payment_succeeded`, `async_payment_failed`, `expired`, `payment_intent.payment_failed`; idempotent stock deduction; refund reconciliation | Spec'd, not implemented | Server package lacks `stripe` SDK; webhook route note exists in `app.ts`; Stripe merchant-country eligibility gate noted in README/spec |

### 7.8 Cross-cutting backend gaps that block UI

1. **No feature API exists at all** — every screen from Homepage batches to Admin transactions is blocked on backend implementation or on an approved temporary "UI with empty/error states only" approach.
2. **Undefined contracts** listed above (operator batch list, stats shapes, admin aggregations/activity, checkout session creation, payment status lookup, AI chat, uploads, human-readable IDs, per-screen filter params).
3. **No upload/hosting contract** for batch image, crop image, profile photo (spec mentions ImgBB in the User model field description but no env var/service is configured in either `.env.example`).
4. **No email transport** for password reset / email verification.
5. **No seed data** — required by spec (≥8 crops, 2 verified operators, ≥10 batches in mixed states, paid orders, usable admin credentials) before realistic UI verification.
6. **No `extended` Stripe fields policy** for what payment identifiers may be displayed in buyer/admin UI.
7. **Error codes**: Express returns only `message`; UI states (e.g., verification pending, duplicate batch, crop in use, unauthorized, sold out) need stable `code` values agreed with backend. For `requireVerifiedOperator`, the message must include `OPERATOR_NOT_VERIFIED` (already implemented).

---

## 8. Risks and Blockers

### 8.1 Hard blockers (must be resolved before dependent phases)

| ID | Blocker | Impact | Recommended resolution |
|---|---|---|---|
| B1 | **Zero feature API routes on the server** (`/api/*` → 404) | Homepage batches, `/batches`, `/batches/[id]`, all dashboards, payments, AI cannot show real data | Separate, explicitly approved backend implementation phases before/alongside UI phases; UI phases can ship structure + loading/empty/error states first |
| B2 | **Undefined API contracts** (Section 7) — stats, lists, filters, checkout session, payment status lookup, AI, uploads | Risk of inventing fields ("fabricated API data") | Freeze a contract document per module before building that module's UI |
| B3 | **No checkout/status-lookup endpoints** for the pre-order → Stripe → result flow | `/batches/[id]` order flow and `/payment/*` pages cannot function | Define contracts; keep Stripe secret keys server-side only; no client Stripe secret usage |
| B4 | **No email transport + BetterAuth `sendResetPassword`/email verification not configured** | `/forgot-password`, `/reset-password`, register verification message cannot work | Decide provider & env var (server-side only); enable hooks; adjust register copy if verification stays off |
| B5 | **Profile photo / batch image / crop image upload has no endpoint or hosting** | Photo upload, image replace/remove, crop image, add-batch image fields are non-functional | Decide hosting (e.g., ImgBB as spec hint or another service) and multipart/URL contract |
| B6 | **Python/other tooling absent** — not a blocker; noted only that no image optimization pipeline exists yet | 126 PNGs (226.82 MB) not app-ready | Curate and compress assets in Phase 01 with available Node tooling or `next/image` |

### 8.2 Model ↔ export mismatches (need agreed display mapping; some need backend fields)

| Area | Export shows | Model/reality | Impact / recommendation |
|---|---|---|---|
| Order status label | "Completed" (buyer dashboard/orders) and "Delivered" (operator/admin) | `Order.status` enum has `delivered` (no `completed`) | Map `delivered` → "Completed" on buyer screens or unify to "Delivered"; **decision D8**; filter "Completed" must query `delivered` |
| Payment status labels | Buyer: Pending / Successful / Failed / Cancelled / Refunded; Admin: Pending / Succeeded / Failed / Cancelled / Refund Pending / Refunded; Operator orders: Paid / Pending / Failed / Refund Pending / Refunded | `Payment.status`: `pending, succeeded, failed, cancelled, refund_pending, refunded`; `Order.paymentStatus`: `unpaid, paid, refund_pending` | Two different badge systems exist (order.paymentStatus vs Payment.status). Define a single central mapper: e.g., order `unpaid` → "Pending/Unpaid", `paid` → "Paid", `refund_pending` → "Refund Pending"; payment `succeeded` → "Successful (buyer) / Succeeded (admin)". Do not mix |
| Batch display status | Available / Upcoming / Sold Out / Open / Dispatched / Delivered / Cancelled | `Batch.status`: `open, dispatched, delivered, cancelled`; `Sold Out` = `availableKg === 0`; "Upcoming" (harvestDate in future) and "Available" (open with stock and future date?) are derived concepts not in the model | Define derivation function once (`deriveBatchDisplayStatus(batch, now)`). Note operator My Batches table shows stored statuses (Open/Dispatched/Delivered/Cancelled) while Overview table shows derived (Available/Upcoming/Sold Out/Completed/Cancelled) — **clarify intended mapping** |
| Human-readable IDs | `#KH-2026-418`, `KH-ORD-9421`, `ORD-2026-1042`, `KH-B-2026-108`, `BATCH-2026-0412`, `PAY-2026-8891`, `PAY-2026-8841` | Models have only Mongo `_id` + Stripe IDs; no code/number fields | **No ID generation exists.** Decide: display truncated `_id`/Stripe reference until backend adds a code field, or add a derived display id server-side later (**D8**). Search "by Order ID" then must match `_id` or an agreed field — contract needed |
| Order closing / expected harvest / delivery timeline | "Order Closing 10 June 2027", "Expected Harvest", "Scheduled for Harvest" timeline | `Batch.harvestDate`, `Order.harvestDate` exist; no `orderClosingDate`; order timeline events (`Order Placed`, `Payment Confirmed`, `Scheduled for Harvest`, delivered) are not stored as timestamps except `createdAt`/`updatedAt` and payment timestamps | Show only derivable steps; timeline for `delivered`/`cancelled`/`failed` needs rules; order-closing date is unavailable unless derived (e.g., harvestDate minus N days) or omitted — **decision/contract** |
| Operator verification states | Pending, Verified, and "Verification Not Approved" + Contact Support | `User.isVerified` boolean only | Drop "Not Approved" or add model state later (**D12**). Gate copy should follow spec wording where it differs: spec — *"Your account is waiting for admin verification. You can create batches after you are verified."*; export gate panel — *"Operator Verification Pending — Batch creation becomes available after Admin verification…"* |
| Farm info on Batch Details | Farm story, "Verified" badge, 18 family-run orchards, gallery | `Batch` stores `operatorName, operatorEmail, farmName`; no verified flag, story, or gallery | Batch detail API must include operator verification or UI omits badge; static story copy cannot be derived — omit or use `description` only |
| Batch `deliveryCharge` | Present in Edit Batch drawer & order totals; **absent from Add Batch form**; model requires it (no default) | `Batch.deliveryCharge` required number ≥ 0 | **D5** — add "Delivery Charge (BDT)" field to Add Batch form (recommended; keeps model intact) or agree a default policy with backend |
| Crop categories | Admin filter/modal lists "Fruits / Vegetables / Grains & Rice / Spices" (4 options, pluralized labels) | Enum: `Fruit, Vegetable, Rice & Grain, Fish, Honey & Dairy, Spice` | Use the 6 enum values with correct display labels; do not ship 4-option filter |
| Crop form fields | Name, category, season, image | Model also has `description` (and `isActive`) | Check model requirements for `description` — if required, the Add/Edit Crop form is missing a field (must verify during contract freeze; `description` appears to have no default) |
| Admin "New crop created" summary "Total Crops 11 / Active 9 / Inactive 2" | — | Computable from `isActive` | No change |
| Admin transactions currency | BDT plus "USD $420.00 (separate currency)", currency filter BDT/USD, "Stripe Charged Amount" vs "Order Total (BDT)" | `Payment`: `orderAmountBdt`, `amount`, `currency` (from `STRIPE_CURRENCY` single value); no FX rate fields in model | USD display is sample-only unless backend supports it; recommend showing single configured currency (**D11**) |
| Auth "Remember me" | Checkbox on login | BetterAuth `rememberMe` option exists; not explicitly configured (default true) | Pass `rememberMe` from checkbox; verify client API support in installed BetterAuth |
| Admin user verification filter | "All / Pending / Verified" with buyer "Not Applicable" | `isVerified` boolean applies to all users (buyers default false) | UI must scope "Pending/Verified" to `role === operator`; buyers show "Not Applicable" |
| Verification pending badge count | Admin sidebar "Manage Users [5]" | Count of operators with `isVerified:false` | Must come from admin stats/users API |

### 8.3 Design/export risks

| ID | Risk | Detail / mitigation |
|---|---|---|
| R1 | **Design-system component sticker sheets missing** | md references `@components/{badge,button,card,skeleton,typography}.html`; folder absent. Rebuild primitives from inline usage and tokens; treat the md as the token source |
| R2 | **Fixed-width frames** | Desktop exports set `w-[1280px]`, `w-[1160px]`, `w-[1120px]`; naive copy breaks < 1280px. Rebuild with responsive containers (`max-w-[1280px] mx-auto px-5 lg:px-8`) |
| R3 | **Inline JS state machines** | Every export has IIFE scripts (drawers, modals, filters, tabs, sample arrays, chart injection). Must be re-implemented as React state/hooks; none of the vanilla JS should be copied wholesale |
| R4 | **Review-only controls** | State switchers/skeleton preview/role switcher — remove (Section 3.5) |
| R5 | **Broken mockup links** | `.html` relative paths, `#orders`, `#payments`, `#profile`, "AI Assistant" pointing to `#how-it-works` on homepage/About/404/payment pages, wrong paths in state boards. Use the Section 2.3 map |
| R6 | **Material Symbols + icon accessibility** | Icon-only buttons (bell, password toggle, close, action menus) need `aria-label`s; icon font loading via Google Fonts must move to self-hosted/`next/font` or an icon library |
| R7 | **Fabricated data inside export scripts** | 33 `lh3.googleusercontent.com` URLs, sample rows, fake Stripe IDs `cs_live_…`/`pi_…`/`re_…`, fake contact details. Must never be copied into components or fixtures shipped to users |
| R8 | **Placeholder contact/social/legal content** | Footer email `contact-placeholder@krishihaat`, phone `+880 1XXX-XXXXXX`, address `Dhaka, Bangladesh (Placeholder)`, `#facebook/#instagram/#x`, `#terms/#privacy`, Help & Support → About. Needs real values or removal (**D9**) |
| R9 | **Asset weight/organization** | 226.82 MB PNGs, 22 unique images. Curate, deduplicate, optimize, and place under `client/public/images/...` with meaningful names; no 2 MB PNGs in production |
| R10 | **Typography/format details** | Tabular numerals, ৳ symbol with `font-sans`/proper locale formatting; samples mix `৳128` vs `৳145 / kg` and lakh-style `৳18,46,200` vs `৳1,842,500` vs `৳14,680`. Choose one `Intl.NumberFormat('en-BD' or 'en-IN'?)` policy — recommend standard grouping (`en-US`-style `1,842,500`) for consistency unless BD lakh grouping is explicitly wanted |
| R11 | **Next 16.5 specifics** | `cacheComponents`, `proxy.ts` vs `middleware.ts`, async `params`/`searchParams`, `useSearchParams` Suspense requirements. Read `client/node_modules/next/dist/docs/` before coding (per `AGENTS.md`) |
| R12 | **Accessibility** | Modals/drawers need focus management, `role="dialog"`/`aria-modal`, Escape + overlay close, return focus; forms need associated labels (exports often use placeholders only), error announcements, visible focus rings, contrast checks |
| R13 | **Duplicate export copies** | Desktop folder + zip duplicates; use only `docs/Krisihat_UI` |

### 8.4 Fabricated sample data found in exports (do not ship, do not treat as contracts)

- **Conflicting payment/order identity:** `PAY-2026-0891` appears as a ৳9,500 Himsagar Mango payment (admin transactions) **and** as a ৳6,300 Dinajpur Shahi Lychee cancelled payment (payment cancel). `ORD-2026-1042` is reused for the ৳9,500 Rajshahi Himsagar order (success) **and** the ৳6,300 Dinajpur Shahi Lychee order (cancel). `#KH-2026-418` (buyer) is the same "Himsagar Mango · Tariqul Hasan · 10 kg · 14 Dec 2026" order shown as "Confirmed" in buyer views and "Paid" in operator views with different amounts (৳1,280 vs operator revenue sample).
- **Math inconsistencies:** Operator Batch Orders desktop revenue `৳56,832` vs mobile row totals (e.g., `৳7,680` for 60 kg × ৳128 excluding delivery) and detail sheet total `৳7,860` (including ৳180 delivery) — delivery charge differs from the add-batch/edit sample (৳60/৳80) and admin detail (৳250). Admin All Batches summary: `Total 142` vs `Open 68 + Dispatched 29 + Delivered 41 = 138` (cancelled omitted / mismatch). Admin Transactions: `128 succeeded + 9 pending + 6 failed = 143 ≠ 149 total` and "9 of 149" vs "9 of 12" style pagination counts vary between exports.
- **Inconsistent identifiers/names:** Batch IDs `KH-B-2026-108` vs `BATCH-2026-0412`; order IDs `#KH-2026-418` vs `KH-ORD-9421` vs `ORD-2026-1042` vs `ORD-2026-1038`; farm/operator names change between screens (Green Valley Farmers Group, Padma Valley Growers, Baraendra/Barendra Agro Farm, Sundarban Orchard Co., Karim Agro Farm, Barind Fresh Harvest, Sylhet Hill Growers, Madhabpur Orchard Group, Bikrampur Harvest Co-op, Bogura Agro Collective, Padma Char Farmers Collective); operators/admins differ ("Rafiqul Islam" operator, "Tariqul Hasan" buyer on dashboard vs "Tariqul Islam Admin" in admin sidebar, "Farhana Yasmin" buyer, "Md. Rafiqul Islam" operator on batch detail).
- **Stripe IDs:** `pi_3Qx8KrishiHaat9418`, `pi_3QZ9x2LkdIwHu7ix`, `cs_live_c3D4e5F6g7H8`, `re_3QZ8k1…` — fabricated strings (and "live" prefixes in samples); real IDs must come from the API and should be test-mode in development.
- **Remote thumbnails:** `lh3.googleusercontent.com/aida/...` URLs in desktop admin/crops/transactions/all-batches JS arrays — not project assets.
- **Placeholder contact info & links:** `contact-placeholder@krishihaat`, `+880 1XXX-XXXXXX`, `Dhaka, Bangladesh (Placeholder)`, `#facebook/#instagram/#x`, `#terms/#privacy`.
- **Unrealistic state switches as UI:** all "state" tabs in screens are review-only devices, not product features.
- **Sample numbers:** KPI figures (1,482 users, 86 operators, 142 batches, ৳18,46,200 revenue, 12 orders, ৳14,680 spent, etc.) are illustrative only and must come from the API (or show empty/zero states honestly; export itself has a "revenue unavailable — zeros are not shown" state).

### 8.5 Decisions needed from you (please confirm with Phase 01 approval)

| ID | Decision | Options / recommendation |
|---|---|---|
| D1 | **AI Assistant access** | (a) Public page, chat requires login (recommended; matches spec `verifyUser` middleware on `POST /api/ai/...`), or (b) whole route requires login. Suggested prompts are static UI copy |
| D2 | **Forgot/Reset password + email delivery** | Enabling BetterAuth `sendResetPassword`/`resetPassword` needs an email provider (SMTP/Resend) and env vars — none exist. Options: configure a real provider now, or build the screens with contract-ready wiring and defer sending; also confirm whether email verification is enabled (`requireEmailVerification`) |
| D3 | **Register role selector** | Stitch export is buyer-only; spec allows public operator registration (farm name required, starts unverified). Recommended: add a "Buyer / Farming Operator" choice + conditional farm/group name field (deviates slightly from export, satisfies spec & "Become a Farm Partner") |
| D4 | **Single password policy** | Existing: 6–128 + upper & lower. Register export hint: "8+ characters" + strength meter. Reset export: 8+, upper+lower, number, special char. Recommended: unify to 8+ with upper, lower, number (and optionally special) across client validation, BetterAuth config, and tests — requires modifying existing `auth-validation.ts` + tests (not in this audit) |
| D5 | **Add-batch `deliveryCharge`** | Model requires it; export add form omits it. Recommended: add "Delivery Charge (BDT)" field (default e.g. 80 or blank required) to the add form so no server change is needed; confirm validation (≥ 0) |
| D6 | **Register confirmation copy vs auto sign-in** | Either enable email verification (needs email transport; change copy/auth behavior) or keep auto sign-in and change the success message to a "Welcome / account created" toast + redirect. Recommended: keep auto sign-in for now, adjust copy |
| D7 | **Review-only controls removal** | Confirm stripping all state switchers / skeleton preview / role preview buttons in production (recommended, mandatory) |
| D8 | **Status labels & ID displays** | Confirm display mapping: `delivered` → "Completed" (buyer) / "Delivered" (operator/admin)?; payment label per surface; how to show Order/Batch/Payment identifiers absent model codes (e.g., truncated `_id`, or wait for backend code fields); order timeline steps to show for each status |
| D9 | **Content placeholders** | Terms of Service & Privacy Policy pages (create minimal real pages vs remove links), Help & Support destination (About/contact vs no link), social links (real URLs vs hide), "Become a Farm Partner" CTA target (operator registration vs About section), footer contact details (real values vs generic) |
| D10 | **Image assets** | Approve copying/optimizing a curated subset of Stitch PNGs into `client/public/` (which ones, and whether the 4 broken `../../images/*.jpg` references should be dropped in favour of real `Batch.image` URLs) |
| D11 | **Stripe currency display** | Drop the USD "separate currency" sample from Admin Transactions and show single configured currency (recommended; model has one currency per payment and one `STRIPE_CURRENCY`) |
| D12 | **"Verification Not Approved" state** | Not representable with `User.isVerified` boolean. Recommended: ship only Pending and Verified; drop "Not Approved/Contact Support" until/unless backend adds a state |
| D13 | **Homepage/listing data before backend exists** | Approve Phase 01 building the homepage "What's Fresh This Season" section wired to `GET /api/batches` with honest loading → empty/error states until the backend endpoint exists (no hardcoded sample batches) |

---

## 9. Recommended Grouped Implementation Phases

> **Gate:** No phase below has started. Phase 01 begins only after your explicit approval (and decisions D1–D13 as they affect each phase). The backend does not exist yet; phases are ordered so that visual/static work can proceed while backend contracts are agreed, and data-dependent screens are built only when their contracts are frozen. Any server work is a **separate, explicitly approved track** — not part of this audit.

### Phase 01 — Design foundation, app shell & static public pages

- **Scope:** Tailwind 4 `@theme` tokens (colours, typography scale, spacing, radii, shadows, motion constants) in `src/styles/globals.css`; wire `globals.css` + `fonts.ts` into `layout.tsx`; base UI primitives (`Button`, `Badge`, `Card`, `Input`, `Select`, `Checkbox`, `Textarea`, `Skeleton`, `EmptyState`, `Modal`, `Drawer/Sheet`, `Toast` host, `Pagination`, `StatusBadge`, `Avatar`); public `Navbar` (desktop + mobile drawer, auth slot placeholder), `Footer`; public layout; pages `/` (Home — hero, trust strip, "What's Fresh This Season" data section with honest loading/empty/error states wired to API client, how-it-works, story, partner CTA), `/about`, `not-found.tsx` (custom 404 + reusable `NotFoundView` for unknown routes); global `loading.tsx`/`error.tsx` boundaries; providers shell; curated/optimized assets in `client/public/`; responsive verification 375/390/768/1280/1440.
- **Depends on:** D7, D9, D10, D13 approval. No backend required for static pages; homepage batch section uses `GET /api/batches` (will show empty/error until backend exists).
- **Exit criteria:** tokens match md; Home/About/404 match Stitch intent across breakpoints; no sample data; no old backup designs; fonts/icons self-hosted; TypeScript/lint/tests green.

### Phase 02 — Authentication & access-control UI

- **Scope:** Session provider + `useSession`; `/login`, `/register` (+ role selector/farm name per D3), `/forgot-password`, `/reset-password`; validation and all auth interaction states from boards #1, #6, #7; show/hide password, remember me, Google button conditional; redirect rules (role landing, `returnTo` safe-path handling, authenticated users away from auth pages); route guard for `/dashboard/*` and role layouts; logout; navbar auth state (avatar dropdown with role badge, dashboard link, logout); toast on login/logout/register; auth pages copy per D4/D6.
- **Depends on:** D2, D3, D4, D6 decisions (D2/D6 may require approved changes to existing `client/src/lib/auth.ts` and possibly new email env vars — changes beyond this audit must be explicitly approved); existing BetterAuth setup for login/register.
- **Exit criteria:** all auth states implemented; protected routes redirect correctly by role; 401 token failures route to login with returnTo; auth unit/integration tests still pass (and updated for D4 if approved).

### Phase 03 — Public harvest catalog & pre-order UI

- **Scope:** `/batches` with URL search params (`useSearchParams`/`router.push`), search, category, 64-district searchable filter, sort (price asc/desc, harvest soonest, recommended), active chips, clear filters, server pagination 9/page, loading skeletons, empty/no-results/error states; mobile filter bottom sheet + pagination indicator; `/batches/[id]`: gallery/header, price/delivery/min-order/harvest info, availability states (available, low stock, sold out, past date, cancelled), operator/admin restricted action, logged-out "Sign in to Pre-order" → login with return-to, buyer pre-order drawer/bottom sheet (buyer info prefilled from session, 64-district select, quantity bounds, live summary), submit → order + checkout redirect (contract-gated), validation/loading/error states; related harvests; batch not-found state.
- **Depends on:** B1/B2 backend batches/crops/orders + checkout-session contract; D8 mapping. *UI skeleton/filters can start once contract is frozen; data requires backend endpoints.*
- **Exit criteria:** filter reload persistence works via URL; all 7 batch states from state board #4 implemented; no hardcoded batches.

### Phase 04 — Buyer dashboard & shared profile

- **Scope:** Shared dashboard shell (collapsible/fixed sidebar, mobile drawer, top bar with avatar dropdown, role-aware nav, logout) + layout guards; `/dashboard/user` (KPI cards, quick actions, recent orders, upcoming harvests, loading/empty/error states); `/dashboard/user/orders` (summary, filters/search/date/sort, table/cards, order details drawer/sheet, timeline, empty/no-results/loading/error states); `/dashboard/user/payments` (summary, filters, table/cards, payment details drawer, refund box, help card, states); `/dashboard/profile` (profile card, personal info form with photo upload, 64-district combobox, operator-only farm field, read-only email/role, account info, unsaved-changes guard, validation, save/error states; role-adaptive shell).
- **Depends on:** B1/B2 orders/payments APIs (contracts for my-lists, aggregates, payment fields, filters); B4/B5 profile photo upload; orders/payments display mapping (D8). Profile form fields can be built on existing BetterAuth `update-user` immediately; photo upload awaits B5.
- **Exit criteria:** buyer states boards #8, #9, #10, #23 fully implemented; no sample rows; role guard verified.

### Phase 05 — Operator dashboard & batch management

- **Scope:** `/dashboard/operator` (verification gate for unverified operators, KPI cards, batch performance progress, recent batches, recent pre-orders, tips; loading/empty/error states); `/dashboard/operator/my-batches` (summary, search/filters/sort, table/cards, action menu per status, edit-batch drawer/sheet, confirmation modals for delete/cancel/dispatch/deliver with exact warnings, states); `/dashboard/operator/add-batch` (crop select from API, title, description, image upload/preview/replace/remove, 64-district searchable input, future-only harvest date, total kg, price/kg, min order, **delivery charge per D5**, live preview panel, validation + server error banner, unverified gate, success banner + View Created Batch); `/dashboard/operator/my-batches/[id]` (batch info panel + public link, quantity breakdown, summary cards, order/payment/date filters, table/cards, order details drawer/sheet, empty/no-matches/loading/error/access-denied states).
- **Depends on:** B1/B2 operator/batches/orders APIs (operator batch list, stats, create/patch/status/delete, batch orders contracts); B5 batch image upload; D5, D8, D12.
- **Exit criteria:** state boards #11, #12, #13, #14 implemented; "Delete only when Open & 0 sold" and "Cancel warns Refund Pending" enforced in UI and error-handled from server; verified-only gating verified against 403 `OPERATOR_NOT_VERIFIED`.

### Phase 06 — Admin dashboard & management

- **Scope:** `/dashboard/admin` (pending-verification alert, KPI cards, "Orders Over Time" chart with Recharts + 6/12-month toggle + tooltip, quick actions, platform status card, recent activity list, loading/empty/error/revenue-unavailable states); `/dashboard/admin/crops` (summary, filters with full 6-category enum, 9/page table/cards, add/edit crop modal/sheet with full enum + image, activate/deactivate, delete with blocked modal + deactivate instead, states); `/dashboard/admin/users` (summary, pending banner, search/role/verification/64-district/sort filters, table/cards, user details drawer/sheet, verify/unverify confirm modal + updating/failure states); `/dashboard/admin/batches` (summary, read-only filters incl. date range, table/cards, read-only details drawer/sheet, states — no skeleton preview); `/dashboard/admin/transactions` (summary cards single currency per D11, multi-field search, full filter parity on mobile, table/cards, read-only details drawer/sheet, status guide, states — no skeleton preview).
- **Depends on:** B1/B2 admin APIs + stats/activity contracts; Recharts (new dependency); crop model `description` check; D11, D12.
- **Exit criteria:** state boards #15–#19 implemented; admin actions update UI from server responses; non-admins cannot access any admin route.

### Phase 07 — Payment result pages

- **Scope:** `/payment/success`, `/payment/cancel`, `/payment/fail` with compact public header, status hero variants, order summary, payment summary/details, progress timeline, refresh status (polling with manual refresh), loading/processing/refund-pending/expired/succeeded-instead/failed/cancelled states, missing-reference, order-unavailable, unauthorized, details-unavailable and retry states; "Continue/Try Payment Again" wired to checkout endpoint when backend permits; state boards #20–#22.
- **Depends on:** B3 Stripe Checkout + webhook + status lookup contract; D8/D11.
- **Exit criteria:** redirect from Checkout lands correctly with `session_id`; pages never treat URL as proof of payment; all states render from real API status.

### Phase 08 — AI Assistant UI

- **Scope:** `/ai-assistant` per D1: hero/info panel (desktop) / collapsible info (mobile), chat card with welcome message, 5 suggested prompts, message list (user/assistant), composer (textarea + Send, Enter behavior, disabled states), typing indicator, error + Retry preserving conversation, busy/quota state, New Chat reset, disclaimer, discovery cards, "Need Fresh Harvests?" CTA; state board #5.
- **Depends on:** B2 AI contract (`POST /api/ai/chat`), D1; auth state for composer.
- **Exit criteria:** no client-side Gemini call, no API key in client; all chat states implemented; graceful 401/429 handling.

### Phase 09 — Cross-cutting QA, accessibility & hardening

- **Scope:** full responsive sweep (375, 390, 768, 1024, 1280, 1440); focus management/keyboard for modals, drawers, menus; contrast and focus-visible checks; reduced-motion handling; empty/loading/error audit across every screen; real-data verification against seed data (once seed exists per spec); removal audit for all review-only controls, sample data, placeholder links/contact info, remote image URLs; unit/component tests for status mappers, formatters, validators; final visual comparison against Stitch desktop/mobile exports.
- **Depends on:** completion of prior phases and backend/seed availability.
- **Exit criteria:** spec §25 acceptance list satisfied; no fabricated data anywhere; all states reachable with real data.

### Suggested approval package for Phase 01

Please confirm: **(1) approval to start Phase 01 only** (design foundation + app shell + Home/About/404 + shared primitives), **(2) decisions D7, D9, D10, D13** (and any of D1–D12 you want locked now), and **(3) whether a separate backend-contract/implementation track should be planned next** so Phases 03–08 are not blocked.

---

## Appendix A — Export folder naming anomalies

- Standard screen naming: `<name>_desktop_1440px` / `<name>_mobile_390px`.
- Exceptions: `forgot_password_*`, `reset_password_*` lack the `krishihaat_` prefix; `krishihaat_payment_failed_desktop` / `krishihaat_payment_failed_mobile` lack the `_1440px` / `_390px` suffix; homepage is `krishihaat_desktop_homepage_1440px` / `krishihaat_mobile_homepage_390px` (word order differs).
- 23 state boards have no desktop/mobile suffix and are not routes.
- 202 files total: 1 md + 75 `code.html` + 126 PNG; 40 folders contain `images/`.

## Appendix B — Files/areas inspected with "no change" assurance

No existing file in `KrishiHaat/` was modified during this audit. The only project file created is this report (`docs/ui-audit-report.md`). `client/`, `server/`, `docs/Krisihat_UI/`, lockfiles and configs are untouched. Temp analysis scripts/digests live in `C:\Users\Lenovo\AppData\Local\Temp\opencode\audit\` and are not part of the repository.
