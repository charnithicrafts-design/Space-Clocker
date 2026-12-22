# Space-Clocker Project Memory (Compact Handoff)

> **Purpose:** Concise, `/compact`-ready checkpoint of product architecture, team workflow, active milestones, and hard-won scars. Personal/private motivation and campus cohort details are stored in `share_tier=private` partner memory rather than committed here.

---

## 1. Product Soul & Architecture
- **Core Identity:** Local-first, offline-capable PWA productivity & career-trajectory OS (React 19, TypeScript, Vite 6, Tailwind CSS v4 `@theme`, Framer Motion, Lucide React, Web Audio `SoundManager`, PGlite Postgres-in-WASM inside a Web Worker via Comlink).
- **Four Core Modes:** Dashboard (*Momentum Engine*), Nebula (*Architect Mode* / multi-year milestones), Orbit (*Daily Scheduler* + *Void Protocol* anti-habits), and Stellar Matrix (*Skills Matrix* radar chart — avoid "Void" terminology here).
- **Dual Vocabulary Engine (`src/utils/vocabulary.ts`):**
  - **Original Mode:** Cosmic/sci-fi telemetry terminology.
  - **People Mode:** Everyday plain-language terminology (*Goals, Tasks, Habits to Avoid, Cloud Sync*) — decoupled strictly at the presentation layer with zero DB schema bloat.
  - Switcher lives cleanly right above App Settings on desktop sidebar and in Settings (`/settings`) — no intrusive floating mobile pill.
- **Three Visual Themes (`src/utils/theme.ts`, `src/index.css`):**
  - `cosmos` (Original obsidian + electric cyan)
  - `astronaut` (NASA/Artemis vacuum black + ceramic + orbital blue + thermal foil taupe)
  - `sunny-iris` (Charnithi launch poster royal purple + golden iris core + lavender + sprout green — ease of eye)
- **Sync Engine (`src/db/yjs-sync.ts`, `src/services/SyncService.ts`, `api/sync/upload.ts`):**
  - True **Y.js CRDT** with flat top-level `Y.Map`s (`singleton:<table>`, `rows:<table>`, `fields:<table>`, `counters`).
  - **CRDT PN-Counters** sum `profile.xp` (accounting for `XP_PER_LEVEL` wrap-around), `stats.tasks_completed`, `stats.total_focus_hours`, and `void_tasks.engaged_count` across devices.
  - `sync_metadata` stays strictly device-local and persists `yjs_state` (migration v8).
  - Atomic **Pull → Merge → Reconcile → Push** (`syncBidirectional()`) + server-side `Y.mergeUpdates` in `api/sync/upload.ts`, with auto-migration for legacy GZIP JSON snapshots (`0x1f 0x8b`).
- **Payments & Legal (`api/create-order.ts`, `api/verify-payment.ts`, `api/razorpay-webhook.ts`, `api/db/schema.ts`, `src/components/legal/LegalHub.tsx`):**
  - Tiers: **Temporal Burst** (`₹10` / `1000` paise one-time) & **Quantum Uplink** (`₹100` / `10000` paise 3-month non-recurring pass), INR-only, gateway fee (`2.36%` incl. GST on fee) absorbed by Charnithi, currently under `₹20L` GST threshold.
  - Server-authoritative pricing by `tier`, HMAC-SHA256 verification with `crypto.timingSafeEqual`, Postgres `payments` ledger + `user.premiumTier`, and webhook handling for `payment.captured`, `payment.failed`, `refund.processed`.
  - Public `/legal/refund-policy`, `/legal/terms`, `/legal/privacy` routes (no PGlite WASM wait) linked from Landing Page footer and `SyncPaywallModal`.

---

## 2. Team & Working Conventions
- **Team Roles:** Eleanor (Human Experience & Empathy), Chloe (Brand & Storytelling), Winston (System Architect), Amelia (Lead Developer), Sally (UX/UI Design), Murat (QA Test Architect), John (Product Manager).
- **Git Discipline:** Reversible atomic commits using conventional commit messages (`feat(...)`, `fix(...)`, `docs(...)`, `chore(...)`, `test(...)`).
- **Verification Gate:** Never claim done without running `npm run lint`, `vitest`, and `npm run build` (or honestly reporting if `node_modules` is unavailable in the environment).
- **No Raw Secrets:** Never store API keys, secrets, or credentials in committed docs or memory.

---

## 3. Hard-Won Scars (Lessons Learned)
1. **Nested `Y.Map` Creation Race:** Two offline docs creating `countersRoot.set(key, new Y.Map())` concurrently causes Y.js LWW to discard one `Y.Map`. **Rule:** Always use deterministic flat top-level `doc.getMap(...)` roots.
2. **Blind Cloud Overwrites:** `triggerBackgroundSync()` previously pushed full gzipped snapshots without merging, silently destroying other devices' work. **Rule:** Always run `syncBidirectional()` + server-side `Y.mergeUpdates`.
3. **XP Level-Up Wrap:** `profile.xp` resets modulo `XP_PER_LEVEL` on level-up. **Rule:** Always track **total lifetime XP** = `(level - 1) * XP_PER_LEVEL + xp` in CRDT PN-Counters.
4. **Sidebar Layout Collapse:** `display: inline-flex` on `.touch-target-compact` made sidebar `NavLink` items wrap 2 per row. **Rule:** Keep `.touch-target` / `.touch-target-compact` sizing-only without `display: inline-flex`.
5. **Test Environment `localStorage` Guards:** Vitest Node environments can lack `localStorage`. **Rule:** Guard all `localStorage` reads/writes with `typeof localStorage !== 'undefined'`.
6. **Razorpay Test Fallback & Prefill:** Never ship hardcoded `rzp_test_...` fallback or dummy phone/email prefill in production checkout. **Rule:** Gate test key fallback to `DEV`/`test` only and prefill from real session/profile.

---

## 4. Active Next Steps (as of `4d6ab21`)
1. Run `npm i` locally, verify `LegalHub.test.tsx`, `SyncPaywallModal.test.tsx`, `npm run lint`, and `npm run build`.
2. Push Drizzle `payments` table to Supabase (`npx drizzle-kit push`).
3. Match test key `rzp_test_TETxMjivOA8qJY` to its Razorpay Dashboard account, complete Live KYC, set Live keys + `RAZORPAY_WEBHOOK_SECRET` in Vercel Production, and run a `₹10` live + refund smoke test.
4. Execute the 30-day student promotion playbook (`resources/artifacts/promotion_strategy_trichy.md`).
