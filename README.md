# Secret Santa

A cozy, multi-room Secret Santa web app built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Drizzle ORM**, and **PostgreSQL** (with an embedded zero-config **PGlite** fallback for local testing).

## Features
- **Multi-room setup:** Create reusable rooms with a shareable **Join Link** (`/room/[slug]`) and a private, spoiler-free **Organizer Link** (`/admin/[token]`).
- **Email verification:** 6-digit OTP code on join (10-minute expiry, resend cooldown, max 5 attempts) prevents typos and duplicates.
- **Hybrid auto-draw:** Countdown timer triggers the draw at midnight **plus** a Vercel Schedules job every 15 minutes **plus** an organizer **"Lock & Draw Now"** button.
- **Fair single-cycle matching:** Atomic database lock prevents double-draws; cryptographically random Fisher-Yates cycle guarantees no self-draws and no 2-person loops (for 3+ friends).
- **Spoiler-free email & unwrap animation:** Emails contain a private magic link (never the match name). Tapping the wrapped gift fires confetti and shows their wishlist, budget, and exchange date.

---

## Run Locally (Zero Credentials Required)

```powershell
cd C:\Dev\SecretSanta
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`. With `.env.local` set to `EMAIL_PROVIDER=console` and no `DATABASE_URL`:
- All 6-digit OTP codes and magic reveal links print directly in your terminal.
- Data persists locally in `.local-pgdata/` (embedded PostgreSQL via PGlite).

### Useful Commands
- `npm.cmd test` — Run Vitest unit & integration tests
- `npm.cmd run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm.cmd run build` — Production build

---

## Going Live (Railway Postgres + Vercel Hobby + Email)

### 1. Database (Railway Hobby)
1. In Railway, create a new project and add **PostgreSQL**.
2. Open the Postgres service → **Variables** → copy `DATABASE_URL`.
3. Tables are created automatically on the first request (idempotent bootstrap). You can also push the schema manually with `npm.cmd run db:push`.

### 2. Email Provider (No Custom Domain Needed)

**Option A — Gmail SMTP (App Password):**
1. Turn on **2-Step Verification** on your Google account.
2. Go to Google Account → **Security** → **App passwords** and create one for "Secret Santa".
3. Set these env vars:
   ```env
   EMAIL_PROVIDER=smtp
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=you@gmail.com
   SMTP_PASS=your-16-char-app-password
   EMAIL_FROM="Secret Santa <you@gmail.com>"
   ```

**Option B — Brevo Free Tier:**
1. Sign up at Brevo, verify your sender email address, and create an API key.
2. Set these env vars:
   ```env
   EMAIL_PROVIDER=brevo
   BREVO_API_KEY=xkeysib-...
   EMAIL_FROM="Secret Santa <you@gmail.com>"
   ```

### 3. Deploy to Vercel Hobby
1. Push this repo to GitHub and import it in Vercel.
2. Add your environment variables in **Settings → Environment Variables**:
   - `DATABASE_URL` (from Railway)
   - `APP_URL` (your deployed URL, e.g. `https://your-app.vercel.app`, no trailing slash)
   - `EMAIL_PROVIDER`, `EMAIL_FROM`, and either `SMTP_*` or `BREVO_API_KEY`
3. Deploy! `vercel.json` automatically registers the **Vercel Schedules** job (`auto-draw`) running every 15 minutes on production.
