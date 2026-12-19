# Secret Santa

Multi-room Secret Santa web app built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Drizzle ORM**, and **PostgreSQL** (with embedded **PGlite** fallback for local testing).

## Features
- **Multi-room setup:** Shareable **Invite Link** (`/room/[slug]`) and private, spoiler-free **Organizer Link** (`/admin/[token]`).
- **Email verification:** 6-digit OTP code on join (10-minute expiry, resend cooldown, max 5 attempts).
- **Hybrid auto-draw:** Countdown triggers the draw immediately when open at midnight, a built-in background check runs every **5 minutes** on Railway, and the organizer can click **Draw Now** anytime.
- **Fair single-cycle matching:** Atomic database lock prevents double-draws; cryptographically random Fisher-Yates cycle guarantees no self-draws and no 2-person loops (for 3+ friends).
- **Spoiler-free email & unwrap animation:** Emails contain a private link (never the match name). Tapping the gift fires confetti and shows their wishlist, budget, and exchange date.

---

## Run Locally (Zero Credentials Required)

```powershell
cd C:\Dev\SecretSanta
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`. With `.env.local` set to `EMAIL_PROVIDER=console` and no `DATABASE_URL`:
- OTP codes and reveal links print in your terminal.
- Data persists locally in `.local-pgdata/` (embedded PostgreSQL via PGlite).

### Useful Commands
- `npm.cmd test` — Run Vitest unit & integration tests
- `npx.cmd tsc --noEmit` — TypeScript check
- `npm.cmd run build` — Production build

---

## Deploy All-on-Railway Hobby (Recommended)

Keeping both the Next.js app and PostgreSQL inside the **same Railway project** keeps the database 100% private (no public TCP proxy needed) and runs the built-in 5-minute auto-draw scheduler automatically.

1. Push this repo to GitHub (`main`).
2. In your Railway project (`spectacular-art`), keep both services:
   - **Postgres** (leave **Public Networking OFF** — private network only).
   - **SecretSanta** (connected to `Kzumaa/SecretSanta@main`; discard any staged delete if present).
3. On the **SecretSanta** service:
   - Under **Settings → Networking**, click **Generate Domain** to get your `*.up.railway.app` URL.
   - Under **Variables**, add:
     ```env
     DATABASE_URL=${{Postgres.DATABASE_URL}}
     APP_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}
     EMAIL_PROVIDER=smtp
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=465
     SMTP_SECURE=true
     SMTP_USER=you@gmail.com
     SMTP_PASS=your-16-char-app-password
     EMAIL_FROM="Secret Santa <you@gmail.com>"
     ```
     *(Or use Brevo: `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY=...`, `EMAIL_FROM=...`)*
   - *(Optional)* `DRAW_CHECK_INTERVAL_SECONDS=300` (defaults to 300s / 5 min).
4. Click **Deploy**. Tables auto-create on the first request.
