# Space-Clocker Strategy: Moving from Razorpay Test Mode to Live Payments

**Status:** Draft Strategy  
**Scope:** `api/create-order.ts`, `api/verify-payment.ts`, `api/db/schema.ts`, `src/components/settings/SyncPaywallModal.tsx`, Legal/Policy Pages, Vercel Environment  

---

## 1. Current State & Gap Audit

| Area | Current Implementation | Gap / Risk for Live Mode |
| :--- | :--- | :--- |
| **API Keys** | `.env` uses `rzp_test_TETxMjivOA8qJY`; `SyncPaywallModal.tsx` falls back to `'rzp_test_TETxMjivOA8qJY'`. | Hardcoded test key fallback could accidentally load in production if `VITE_RAZORPAY_KEY_ID` is unset. |
| **Order Pricing** | `api/create-order.ts` accepts raw `amount` directly from `req.body`. | **Security gap:** A client can pass `{ amount: 100 }` (₹1) for the ₹100 Quantum Uplink tier. Pricing must be derived server-side from `tier`. |
| **Payment Persistence** | `api/verify-payment.ts` verifies HMAC-SHA256 signature and returns `{ success: true }` without writing to Postgres (`api/db/schema.ts`). | Entitlements (`syncTier`, `syncExpiresAt`) are only saved in local browser PGlite (`oracle_config`). Clearing browser storage or switching devices before syncing loses proof of purchase. |
| **Async / UPI Reliability** | Relies 100% on browser `handler` callback calling `/api/verify-payment`. | If a user closes the tab or loses network mid-UPI redirect after money is debited, entitlement is never granted (**no webhook handler**). |
| **Checkout Prefill** | `SyncPaywallModal.tsx` uses dummy values (`Charles Kumar`, `pilot@spaceclocker.io`, `9999999999`). | Real live checkout should prefill from `session.user` when available, or omit dummy placeholders so users enter their actual contact/email for Razorpay receipts. |
| **Legal & Refund UX** | No Refund Policy, Cancellation Policy, Terms of Service, or Privacy Policy screens exist. | **Razorpay KYC blocker:** Live activation requires publicly accessible legal & refund policy URLs on the production domain. |

---

## 2. Phase 1 — Compliance, Refund Policy & Legal Screens (KYC Prerequisite)

Razorpay requires clear, accessible policy pages on your live domain (`spaceclocker.com` / `app.spaceclocker.com`) before enabling live settlements.

### Recommended Refund & Cancellation Policy (Digital Sync Tiers)
- **Temporal Burst (₹10 one-time sync):** Non-refundable once the cloud burst sync has been executed, except in cases of duplicate debit or technical failure where sync could not be provisioned.
- **Quantum Uplink (₹100 / 3-month pass):**
  - **7-Day Satisfaction Window:** Full refund eligible within 7 days of purchase if cloud sync fails to function on the user's device or does not meet expectations.
  - **Duplicate / Failed Capture:** Any accidental double-charge or debited-but-unprovisioned payment is refunded 100% automatically or within 5–7 business days to the original payment method.
  - **No Auto-Renewal Surprise:** Clearly state that the 3-month Quantum Uplink is a **one-time pass** (no surprise recurring auto-debit) unless explicit subscriptions are added later.

### UI Deliverables
1. Create clean, accessible public routes (skipping PGlite init like `/docs` and `/about`):
   - `/legal/refund-policy` (Refund & Cancellation Policy)
   - `/legal/terms` (Terms of Service)
   - `/legal/privacy` (Privacy Policy — highlighting local-first PGlite + encrypted Y.js sync)
2. Add footer links in `LandingPage.tsx` and a compact policy notice + link inside `SyncPaywallModal.tsx` right above **Pay with Razorpay**.

---

## 3. Phase 2 — Server-Side Security, Ledger & Webhooks

### 3.1 Server-Authoritative Pricing (`api/create-order.ts`)
- Replace client-controlled `amount` with a `tier` enum (`'one-time' | 'premium'`):
  - `'one-time'` → `1000` paise (`₹10`)
  - `'premium'` → `10000` paise (`₹100`)
- Attach `notes: { tier, clientId, userId }` to the Razorpay order so webhooks can reconcile the purchase even if the browser closes.

### 3.2 Postgres Payment Ledger (`api/db/schema.ts`)
Add a `payments` table to track every order, capture, and refund:
- `id` (text primary key — `razorpay_order_id`)
- `paymentId` (`razorpay_payment_id`, nullable until captured)
- `userId` (nullable FK to `user.id` when signed in with Google)
- `clientId` (sync client identifier)
- `tier` (`'one-time' | 'premium'`)
- `amountPaise` (integer)
- `currency` (text, default `'INR'`)
- `status` (`'created' | 'verified' | 'captured' | 'failed' | 'refunded'`)
- `expiresAt` (timestamp, nullable)
- `createdAt`, `updatedAt`

### 3.3 Update `api/verify-payment.ts`
- After HMAC-SHA256 verification passes:
  - Update `payments` row to `'verified'` with `paymentId`.
  - If `userId` is present on the session/order, update `user.premiumTier = true` in Postgres so signing in with Google on any new device automatically restores entitlement.

### 3.4 Add `api/razorpay-webhook.ts`
- Verify `X-Razorpay-Signature` against raw request body using `process.env.RAZORPAY_WEBHOOK_SECRET`.
- Handle events idempotently:
  - `payment.captured`: Mark `payments.status = 'captured'` and grant `user.premiumTier = true` if not already set by `/api/verify-payment`.
  - `payment.failed`: Mark `payments.status = 'failed'`.
  - `refund.processed`: Mark `payments.status = 'refunded'` and revoke `user.premiumTier = false` if no other active pass exists.

---

## 4. Phase 3 — Checkout UX Hardening (`SyncPaywallModal.tsx`)

1. **Remove Test Key Fallback in Production:**
   - Require `import.meta.env.VITE_RAZORPAY_KEY_ID` (only allow `rzp_test_...` fallback in `import.meta.env.DEV`).
2. **Clean Prefill:**
   - Pass `prefill: { name: session?.user?.name || profile.name || undefined, email: session?.user?.email || undefined }` — remove hardcoded `'Charles Kumar'`, `'pilot@spaceclocker.io'`, and `'9999999999'`.
3. **Resilience & Clarity:**
   - Pass `clientId` and `userId` into `/api/create-order` so orders are tied to an identity before checkout opens.
   - Show a clear receipt/reference (`order_id` / `payment_id`) on the "Uplink Authorized" success screen so users can quote it for support or refunds.
   - Link to `/legal/refund-policy` and `/legal/terms` directly below the checkout button.

---

## 5. Phase 4 — Live Cutover & Verification Checklist

1. **Locate & Verify Razorpay Merchant Account:**
   - Log into Razorpay Dashboard accounts and match **Account & Settings → API Keys** against current test key `rzp_test_TETxMjivOA8qJY`.
   - Complete business/individual KYC, bank account verification, and submit the live legal/refund URLs.
2. **Generate Live Credentials:**
   - Switch Razorpay Dashboard toggle from **Test Mode** to **Live Mode**.
   - Generate Live API Key (`rzp_live_...` + secret).
   - Create a Webhook pointing to `https://app.spaceclocker.com/api/razorpay-webhook` subscribing to `payment.captured`, `payment.failed`, and `refund.processed`, and copy `RAZORPAY_WEBHOOK_SECRET`.
3. **Configure Vercel Environment Variables:**
   - **Production scope:** Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `VITE_RAZORPAY_KEY_ID`, and `RAZORPAY_WEBHOOK_SECRET` to **Live** values.
   - **Preview / Development scope:** Keep **Test** (`rzp_test_...`) values so staging previews never charge real money.
4. **Live Smoke Test (Before Announcing):**
   - Deploy to production and perform one real `₹10` Temporal Burst payment via UPI/Card.
   - Verify:
     1. `/api/create-order` returns a live `order_...`.
     2. `/api/verify-payment` succeeds and writes to `payments`.
     3. Razorpay webhook delivers `payment.captured` (`200 OK`).
     4. Issue a test refund from Razorpay Dashboard and verify `refund.processed` updates the DB status to `'refunded'`.

---

## 6. Finalized Unit Economics, Fees & Tax Model

Based on our live pricing decisions (**Company absorbs gateway fee**, **Below ₹20L GST threshold / 0% output GST**, **INR-only launch**):

| Metric | Temporal Burst (`₹10`) | Quantum Uplink (`₹100` / 3 mo) |
| :--- | :---: | :---: |
| **Customer Pays** | ₹10.00 | ₹100.00 |
| **Extra Surcharge to User** | ₹0.00 | ₹0.00 |
| **Razorpay Platform Fee (2%)** | ₹0.20 | ₹2.00 |
| **GST on Razorpay Fee (18% of fee)** | ₹0.04 | ₹0.36 |
| **Total Razorpay Deduction (2.36%)** | **₹0.24** | **₹2.36** |
| **Company Output GST (under ₹20L threshold)** | ₹0.00 | ₹0.00 |
| **Net Revenue Settled to Company** | **₹9.76 (97.6%)** | **₹97.64 (97.64%)** |

### Important Operational Notes
- **Refund Fee Leakage:** Razorpay does **not** refund the 2.36% gateway fee when a transaction is refunded (`₹0.24` on ₹10, `₹2.36` on ₹100 is absorbed by the company on refunds).
- **Volume & GST Milestone:** Once annual aggregate turnover approaches `₹20 Lakhs` (`₹18L` alert threshold), register for GST and switch to 18% SaaS output GST (with Input Tax Credit on Razorpay's fee).
- **International Cards (if enabled):** Razorpay charges ~3% + 18% GST = **3.54%** (`₹96.46` net on `₹100`).

