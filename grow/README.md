# GROW — Join. Complete. Earn.

منصة عضويات ومهام ومكافآت: يستقبل الأعضاء مهام لمراجعة محتوى مرئي، يقدّمون تقييمًا حقيقيًا، وتُضاف مكافأتهم (1 ر.س) بعد قبول التقييم، ويطلبون السحب من 10 ر.س.

A members-only platform for content-review tasks, rewards, wallets and withdrawals — Arabic (RTL) first, English (LTR) supported.

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS) · Resend · WhatsApp Business Cloud API · Vercel (+ Vercel Cron or Supabase pg_cron).

---

## 1. What's included

| Area | Where |
|---|---|
| Database schema, RLS, money rules, distribution queue | `supabase/migrations/20261213000100_grow_schema.sql` |
| Database test suite (runs on a local PostgreSQL) | `supabase/tests/`, `npm run test:db` |
| Unit tests (validation, IBAN, encryption, templates, i18n) | `tests/`, `npm test` |
| Public site, auth (register / login / verify / reset) | `src/app/(public)` |
| Member area (dashboard, tasks, review form, wallet, withdrawals, notifications, profile, settings) | `src/app/(member)` |
| Admin (overview, members, TikTok requests, tasks & distribution, reviews, withdrawals, settings) | `src/app/admin` |
| Background worker (distribution batches, reminders, email/WhatsApp delivery) | `src/app/api/cron/tick/route.ts` |
| WhatsApp delivery-status webhook | `src/app/api/webhooks/whatsapp/route.ts` |
| Dictionaries (ar / en) | `src/lib/i18n/dict.ts` |

All 23 required pages exist (home, register, login, password recovery, verification, member dashboard, profile, settings, tasks, task detail, review submission, wallet, withdrawal, transactions, notifications, admin dashboard, members, tasks, reviews, withdrawals, platform settings, terms, privacy).

## 2. How the important rules are enforced

Everything that involves money or permissions is enforced **in the database**, not the browser:

- **Row Level Security** on every table. Members read only their own rows; admin access is checked with `is_admin()` / `is_manager()` / `is_super_admin()`.
- **Column-level grants**: a member can update only `full_name`, `phone`, `locale` on their profile, and only their notification switches. They cannot change status, TikTok username, balances, or anything else.
- **Balances change only through `SECURITY DEFINER` functions** (`submit_task`, `admin_review_submission`, `request_withdrawal`, `admin_update_withdrawal`, …). `wallet_transactions` and `audit_logs` are append-only (update/delete raise an error).
- **No double reward**: one submission per assignment (unique), one review per submission (unique), and a unique index on `(type, reference_id)` in the ledger.
- **No duplicate task delivery**: `unique (task_id, user_id)` on assignments; batches use `ON CONFLICT DO NOTHING`.
- **Admin roles**: `super_admin` (everything incl. balance adjustments and admin accounts), `admin` (members, tasks, money, settings), `reviewer` (review submissions, read members, add notes). Reviewers cannot review their own submissions.
- **Audit log** for registrations, profile self-edits, TikTok changes, status changes, reviews, withdrawals, adjustments, IBAN reveals, task and settings changes.
- **Bank data**: the IBAN is encrypted in the app with AES-256-GCM (`BANK_DATA_ENCRYPTION_KEY`) before it reaches the database. The encrypted column is not selectable through the API at all; finance managers reveal it through `admin_reveal_bank_details`, which records every view.

### TikTok username
Required at registration (`@username`), validated (2–24 chars: letters, digits, `_`, `.`), stored normalized and **unique**. A pending change request also reserves the name. Members can request a change from Settings; by default an admin approves it (toggle in platform settings). For exceptional cases (e.g. a squatted name), a manager can set the username directly with a mandatory reason. **We never ask for TikTok passwords**, and entering a username is **not** treated as proof of ownership — the UI says so.

### Honest reviews
The review form asks real questions (watched fully? clarity, enjoyment, what you liked, what to improve, overall 1–5, notes) and requires an honesty confirmation. GROW never asks for or rewards likes, comments, follows or views. The "Watch content" button records only that the link was *opened through GROW*; the admin review screen states explicitly that this does not prove the video was watched.

### Reward lifecycle
`submit_task` → reward **pending** (+pending balance) → admin accepts → **accepted** → **credited** (pending → available). With "auto credit" off, a manager credits accepted rewards manually. Rejection (reason required, shown to the member) removes the pending amount. A task's reward is locked once members have been assigned.

### Withdrawals
Minimum 10 SAR (configurable). Requesting moves the amount from *available* to *held*. Status flow: `new → under_review → approved → paid` (payment reference required), or `rejected` (reason required, money returned). **Nothing is paid automatically** — the admin confirms a payout only after making the bank transfer. The design leaves room for a licensed payment provider later (call it from the `approved → paid` step).

### Gradual distribution (queue + background jobs)
Starting distribution sets the task to `running`. Every minute the worker calls `process_due_distributions()`:
- picks tasks whose `next_batch_at` is due (row locks with `SKIP LOCKED`, so concurrent runs are safe);
- assigns up to *batch size* (default **100**) eligible members — active, email-verified, not already assigned — chosen at random;
- logs a `distribution_batches` row, queues notifications, and schedules the next batch after the *interval* (default **5 minutes**);
- stops at the target, the budget (`floor(budget / reward)` assignments), or the end date; pauses itself if no eligible members remain;
- on error marks the batch failed, retries with backoff, and sets the task to `failed` after *max retries* (shown on the admin dashboard).

Admins can start, pause, resume, pause the task, cancel or archive, and override batch size / interval per task. No browser timers are involved.

### Notifications
Each event writes an in-app notification immediately and queues email/WhatsApp rows in `notification_logs` (according to the member's consent and preferences). The worker claims rows, sends, and retries failures with exponential backoff up to *max attempts*. If Resend or WhatsApp keys are missing, those rows are marked **skipped** — the platform keeps working with in-app (and email) notifications. "Configured" in the admin settings only means the keys exist; check real delivery in the notification log.

## 3. Setup

### 3.1 Supabase
1. Create a project at supabase.com.
2. **SQL Editor** → run `supabase/migrations/20261213000100_grow_schema.sql` (or `supabase db push` with the CLI).
3. **Authentication → Providers → Email**: enable *Confirm email*.
4. **Authentication → Email Templates → Confirm signup**: include the 6-digit code so `/verify` works, e.g.
   ```html
   <h2>رمز تفعيل حسابك في GROW / Your GROW code</h2>
   <p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p>
   <p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup&next=/dashboard">أو فعّل من هنا / or confirm here</a></p>
   ```
   *Reset password* template: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.
5. **Authentication → URL Configuration**: Site URL = your app URL; add `https://YOUR-APP/auth/callback` to redirect URLs.
6. For production email volume, set a custom SMTP (you can use Resend's SMTP) under **Authentication → SMTP**.
7. *(Optional)* Phone verification: configure an SMS provider under **Authentication → Providers → Phone**, then set `NEXT_PUBLIC_PHONE_VERIFICATION_ENABLED=true`. Until then the profile shows "phone verification not available yet".
8. Create the first super admin after registering normally:
   ```sql
   insert into public.admin_users (user_id, role)
   select id, 'super_admin' from public.profiles where email = 'you@example.com';
   ```
   Further admins can be added from **Admin → Platform settings**.

### 3.2 Environment variables
Copy `.env.example` to `.env.local` and fill in. Generate secrets with:
```bash
openssl rand -hex 32      # CRON_SECRET
openssl rand -base64 32   # BANK_DATA_ENCRYPTION_KEY  (back it up! lost key = unreadable IBANs)
```
Never commit `.env.local`; on Vercel set the same variables in Project Settings.

### 3.3 Resend (email)
1. Add and verify your sending domain at resend.com.
2. Create an API key → `RESEND_API_KEY`; set `EMAIL_FROM="GROW <notifications@your-domain>"`.
3. Emails are sent from the worker with an idempotency key per notification (no duplicates on retries).

### 3.4 WhatsApp Business Cloud API
1. In Meta for Developers create an app with the WhatsApp product and register an official business number.
2. Use a **permanent System User token** → `WHATSAPP_ACCESS_TOKEN`; the number's id → `WHATSAPP_PHONE_NUMBER_ID`.
3. Create and get approval for these templates (category *Utility*), each in **ar** and **en**, with these body placeholders:

   | env var | default name | body variables |
   |---|---|---|
   | `WHATSAPP_TEMPLATE_TASK_ASSIGNED` | `grow_task_assigned` | {{1}} name, {{2}} task title, {{3}} link |
   | `WHATSAPP_TEMPLATE_TASK_REMINDER` | `grow_task_reminder` | {{1}} name, {{2}} task title, {{3}} link |
   | `WHATSAPP_TEMPLATE_REVIEW_RESULT` | `grow_review_result` | {{1}} name, {{2}} task title, {{3}} result, {{4}} link |
   | `WHATSAPP_TEMPLATE_REWARD` | `grow_reward_credited` | {{1}} name, {{2}} amount, {{3}} link |
   | `WHATSAPP_TEMPLATE_WITHDRAWAL` | `grow_withdrawal_update` | {{1}} name, {{2}} amount, {{3}} status, {{4}} link |
4. Webhook (delivery failures): callback `https://YOUR-APP/api/webhooks/whatsapp`, verify token = `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, subscribe to `messages`; set `WHATSAPP_APP_SECRET` to verify signatures.
5. Turn on **WhatsApp notifications** in Admin → Platform settings. Messages go only to members who opted in (consent time is stored).

Test one real message end to end before announcing WhatsApp to members.

### 3.5 Background jobs
- **Vercel Cron** — `vercel.json` calls `/api/cron/tick` every minute (Vercel sends `Authorization: Bearer $CRON_SECRET`). Per-minute schedules need a Vercel Pro plan; on Hobby use the next option.
- **Supabase pg_cron + pg_net** — see `supabase/cron.sql`.
- **n8n / any scheduler** — `GET` or `POST /api/cron/tick` with the bearer header.

Manual run: `curl -H "Authorization: Bearer $CRON_SECRET" https://YOUR-APP/api/cron/tick`.

### 3.6 Run locally
```bash
cd grow
npm install
cp .env.example .env.local   # fill in
npm run dev                  # http://localhost:3000
```
Demo data (**development projects only**; refuses without the flag): `SEED_ALLOW=dev npm run seed:dev`.

### 3.7 Deploy (Vercel)
Import the repo, set **Root Directory** to `grow`, add the environment variables, deploy, then set Supabase's Site URL to the Vercel URL.

## 4. Tests
```bash
npm test          # unit tests (vitest)
npm run test:db   # schema + business rules on a throwaway local PostgreSQL 15+
npm run lint      # TypeScript
npm run build
```
`test:db` covers: TikTok username required/format/uniqueness/normalization; member isolation and blocked privilege escalation; 100-per-batch distribution with the interval, pause/resume, target and budget caps, no duplicates, suspended/unverified exclusion; submissions, double-submit prevention, acceptance (+1 SAR), rejection (no reward), no double credit, manual credit mode; append-only ledger and audit; withdrawals (10 SAR minimum, hold, transitions, reference required, rejection refund); encrypted IBAN not selectable, audited reveal; TikTok change review + audit; reminders once; notification retries/backoff/permanent failure; phone verification sync; dashboard stats.

## 5. Pre-launch checklist (needs your real accounts)
These cannot be verified without your keys; do them on a staging project:
- [ ] Register with a real email, receive the code, verify, log in, reset password.
- [ ] Create a task, start distribution, watch batches appear every interval (Admin → task).
- [ ] Submit a review, accept and reject, confirm wallet changes and notifications.
- [ ] Request a withdrawal ≥ 10 SAR, reveal IBAN, approve, mark paid with a reference.
- [ ] Confirm a real Resend email and a real WhatsApp template message arrive.
- [ ] Try the site on a phone in Arabic and English.
- [ ] Check that a member account cannot open `/admin` and a reviewer cannot open withdrawals.

## 6. Extending
- **Payment provider**: add a server action that calls the provider at the `approved → paid` step and only marks *paid* after a confirmed provider reference (keep the manual path as fallback).
- **TikTok ownership verification**: if an official method becomes available, add a `tiktok_verified_at` column and a verification flow; do not infer ownership from the username alone.
- **Eligibility rules** (country, quality score, …): extend the `eligible` CTE in `process_task_distribution`.
