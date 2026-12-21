# Deployment Guide — Om Sai Fancy Dress (Supabase + Vercel)

This guide walks through deploying **Om Sai Fancy Dress** to production on **Supabase** (Postgres, Auth, Storage, Realtime, RLS) and **Vercel**.

---

## 1. Create & Configure Your Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project (choose **Mumbai `ap-south-1`** for lowest latency in India).
2. **Disable Public Sign-Up (Critical Security Requirement):**
   - Open **Authentication → Sign In / Providers → Email**.
   - Turn **OFF** `Allow new users to sign up` (or disable public sign-ups under **Authentication → Settings → User Signups**).
   - Accounts are created exclusively by the Owner from `/admin/users` via the server-side Supabase Admin API.

---

## 2. Run Database Migrations

Open **Supabase → SQL Editor** and execute the migration files in order:

1. `supabase/migrations/001_schema.sql` — Tables, enums, constraints, GiST date-range indexes, order number sequence, and financial settlement function.
2. `supabase/migrations/002_rls_and_functions.sql` — `FORCE ROW LEVEL SECURITY` on all 12 tables, Owner/Staff policies, concurrency-locked `create_order_atomic` RPC, status state machine RPC, non-PII public tracking RPC, bot-safe visit logging RPC, and Postgres rate limiter.
3. `supabase/migrations/003_realtime_and_storage.sql` — Adds `dashboard_notifications` and `tracking_links` to `supabase_realtime`, creates the `costume-photos` storage bucket (5 MB limit, JPEG/PNG/WebP), and enforces staff/owner Storage RLS policies.
4. `supabase/migrations/005_security_hardening.sql` — Moves internal RLS helpers to a non-exposed `private` schema, switches authenticated RPCs to `SECURITY INVOKER`, locks server-only public tracking/rate-limit RPCs to `service_role`, and indexes all foreign keys (0 Supabase Security Advisor warnings).
5. *(Optional)* `supabase/migrations/004_seed.sql` — Loads 10 authentic fancy dress costumes and 5 sample orders across every lifecycle status.

---

## 3. Bootstrap the First Owner Account

Because public sign-up is disabled, create the shop Owner once in Supabase:

1. In **Supabase → Authentication → Users**, click **Add user → Create new user**:
   - Email: e.g. `owner@omsaifancydress.in`
   - Password: a strong password
   - Check **Auto Confirm User**
2. Copy the created user's **User UID** (`uuid`), then run in **SQL Editor**:

```sql
INSERT INTO public.profiles (id, full_name, email, phone, role, is_active)
VALUES (
  'PASTE-OWNER-USER-UUID-HERE',
  'Om Sai Owner',
  'owner@omsaifancydress.in',
  '+91 98200 45108',
  'owner',
  true
);
```

Once signed in at `/login`, the Owner can create all Staff (and co-Owner) accounts directly inside **`/admin/users`** and customize shop contact details, WhatsApp number, invoice address, and default daily late fee under **Users & Settings → Shop & Invoice Settings**.

---

## 4. Deploy to Vercel

1. Push `om-sai-fancy-dress` to a GitHub/GitLab repository and import it into [vercel.com](https://vercel.com).
2. Add the following **Environment Variables** in Vercel (**Settings → Environment Variables**):

| Variable | Visibility | Value |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | `https://<your-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Project `anon` public key from Supabase Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret (Server Only)** | Project `service_role` secret key (used only for Owner account provisioning & rate-limited public tracking RPCs) |
| `NEXT_PUBLIC_APP_URL` | Public | Your production URL, e.g. `https://omsaifancydress.in` |
| `TRACKING_IP_SALT` | **Secret (Server Only)** | Random 32+ character string (`openssl rand -hex 32`) used to salt visitor IP hashes |

3. Click **Deploy** (Next.js App Router is auto-detected; build command `npm run build`).

> [!IMPORTANT]
> Never set `ALLOW_LOCAL_PREVIEW=true` in production. In production (`NODE_ENV=production`), if Supabase keys are missing the app fails closed instead of falling back to local preview data.

---

## 5. Production Security & Feature Verification Checklist

After deployment, verify each control:

- [ ] **Auth & Roles:** Visiting `/admin` while signed out redirects to `/login`. Signing in as a `staff` user hides **Reports** & **Users & Settings** and returns `403` on `/api/admin/users`, `/api/admin/reports`, `/api/admin/settings`, and `/api/admin/orders/:id/tracking`.
- [ ] **Concurrency Lock:** Two staff submitting simultaneous bookings for the last remaining costume units result in one `201 Created` and one `409 Conflict` (`INSUFFICIENT_STOCK`).
- [ ] **Storage Upload:** Uploading a costume photo in `/admin/stock` stores the image in the Supabase `costume-photos` bucket and displays it cleanly.
- [ ] **Public Tracking & Zero PII:** Opening `/track/[token]` in an Incognito window works without login, sends `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` + `Referrer-Policy: no-referrer`, and never leaks customer address, customer phone, student names, or internal notes.
- [ ] **Bot-Free Visit Logging & Realtime:** Opening `/track/[token]` while signed in as Staff does **not** increment `Total Views`. Opening it in an Incognito browser increments `Total Views`, updates `First Opened` / `Last Opened`, and pops a real-time notification toast on the open `/admin` dashboard.
- [ ] **Rate Limiting:** Bursting requests to `/api/track/[token]/visit` returns `429 Too Many Requests` with `Retry-After`.
- [ ] **30-Day Post-Close Expiry:** Moving an order to `Closed` stamps `expires_at = closed_at + 30 days` on its active tracking link; Owner can revoke or regenerate a link at any time.
