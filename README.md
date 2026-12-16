# QuoteLocal — Johnston County, NC (MVP)

Homeowners in **Johnston County, NC only** describe a job, upload 1–5 photos, confirm their email, and the request goes to the
**top 10 contractors** for that service near their ZIP. Contractors contact the homeowner directly.
No payments, no project management.

Categories: Landscaping, HVAC, Roofing, Septic & Plumbing, Electrical.

> **Status: private preview, not public.** Hosted as a Grok Build app when the owner publishes it from the app tray.
> Nothing is public and no domain is connected. Email stays in console/log mode until a sender is chosen. Nothing is sent.
> The launch seed is the real Johnston County list in `seed/contractors-johnston-real.sql`, with every rating stored as 0.
> `seed/contractors.sql` is still the old SAMPLE/FAKE list and is not loaded.

## Stack
Next.js on Grok Build app hosting (Node) · Postgres (`cursor-app.json`, local PGlite when `DATABASE_URL` is unset) ·
photo bytes in Postgres (this host has no object store) · hourly purge via `vercel.json` cron plus an hourly backup on the next request ·
Turnstile (Cloudflare's public test keys until a real widget is added in App secrets) ·
Grok Build sign-in on `/admin` only (`cursor/identity.ts`) · email behind `EmailSender` (`console` log, `resend`, `cloudflare`).

## Layout
```
src/index.ts        Router: form, /api/quote, /verify, contractor sign-up, /photos, /admin, /dev/outbox, /api/cron/purge
src/pages.ts        HTML pages (home form, contractor sign-up, messages)
src/validation.ts   Form validation: 1–5 photos, image magic-byte check, 5 MB cap, Johnston County ZIP, category
src/ranking.ts      Top-10 ranking (formula below)
src/geo.ts          ZIP lookup + haversine distance
src/email.ts        EmailSender interface, Console/Resend/Cloudflare senders, email templates
src/ratelimit.ts    D1 fixed-window rate limits
src/turnstile.ts    Server-side Turnstile siteverify
src/categories.ts   The 5 launch categories
data/service-zips.json  The 21 Johnston County ZIPs homeowners may submit from (incl. border ZIPs; verified vs zipdatamaps/hometownlocator)
data/base-zips.json     Service ZIPs + 6 nearby towns where contractors may be based (Wilson, Goldsboro, SE Raleigh, Fuquay-Varina, Lillington, Pikeville)
data/contractors.json, seed/contractors.sql   SAMPLE/FAKE contractors (100: 20 per category, 14 in-county + 6 nearby)
scripts/generate-data.mjs   Regenerates the ZIP table and sample seed
scripts/e2e.mjs     End-to-end test against the dev server → writes E2E_RESULTS.md
migrations/0001_init.sql    Postgres schema (photos stored as bytea)
test/*.test.ts      Vitest unit tests
```

## Run locally
```bash
npm install
npm run dev             # next dev on http://127.0.0.1:8787 (PGlite + real seed, ratings 0)
# in another terminal:
npm run e2e             # submission, distance ranking, photo, admin sign-in, purge
npm test                # unit tests
npm run check:predeploy # sample-data and launch rating checks
```
- Form: http://127.0.0.1:8787/ · Contractor sign-up: /contractors/signup · Owner: /admin
- Email log (preview only, nothing sent): http://127.0.0.1:8787/dev/outbox

## Service area
Only Johnston County ZIPs are accepted; any other ZIP gets a friendly "we only serve Johnston County right now" message.
To expand, add ZIPs in `scripts/generate-data.mjs` and run `npm run generate:data`.

## Design
Warm cream/terracotta/forest-green palette, system font stack, inline SVG icons (no external assets), mobile-first,
skip link, visible focus rings, labeled fields, aria-live photo counter. Photo picker supports drag-and-drop,
previews with remove buttons, and a 1–5 counter. Emails are table-based with inline styles for Gmail/Outlook.
Screenshots are in `screenshots/`.

## Flow
1. `POST /api/quote` (multipart): Turnstile check → validation → rate limits (5/hour per IP, 3/day per email) →
   photos into Postgres → request saved `pending` → verification email (token stored as SHA-256 hash). On this preview the email is only logged.
2. `GET /verify?token=…`: atomically marks the request `notified`, ranks contractors, emails the top 10
   (reply-to = homeowner, photo links are tokenized), and sends the homeowner a confirmation. Re-clicks don't resend.

## Ranking
Only contractors in the category whose service radius covers the homeowner's ZIP (and ≤ 50 mi) are eligible.
Distance is the only weight right now (`WEIGHTS` in `src/ranking.ts`: rating 0, volume 0, proximity 1), because no rating has a source link.
The rating and volume terms stay in the code for later, and a rating still counts as zero unless `rating_source_url` is https.

## Before a public launch (not done)
Do not publish this app publicly and do not connect a domain until the owner says so. A private Grok Build app (People you invite) is the review step.
- **Database:** `cursor-app.json` asks Grok Build for Postgres. `npm run build` applies `migrations/` and, when the contractors table is empty, loads the real seed with ratings at 0.
- **Photos:** stored in `quote_photos.bytes`. There is no object bucket on this host.
- **Sign-in:** `/admin` calls `requireIdentity`. Homeowners and contractors have no accounts. On a published app the platform sets `CURSOR_APP_ID` and a missing sign-in is rejected. Locally, with that unset, a request with no identity header is the invented viewer in `cursor/identity.dev.ts`.
- **Purge:** `vercel.json` schedules `GET /api/cron/purge` at minute 17 of every hour. The same job also runs on the next request if an hour has passed, so a quiet cron still deletes expired rows. In production the route accepts `CRON_SECRET` or Vercel's cron header.
- **Bot check:** Turnstile stays. The preview uses Cloudflare's public test keys, which always pass. Put `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in App secrets before a public launch. Do not commit those values.
- **Email:** leave `EMAIL_PROVIDER` unset or `console`. Set `ENVIRONMENT=production` to hide `/dev/outbox`. A real sender (`resend` or `cloudflare`) and `EMAIL_FROM` are still unchosen. Do not email contractors until there is consent and an opt-out.
- **Contact:** no contact email is published.
- **Ratings:** `npm run check:predeploy` fails if a production seed row has a rating without an https `rating_source_url`. The launch seed is all zeros.

## Data retention (2 days)

Every homeowner request is **hard-deleted 48 hours after it is submitted**: contact info, ZIP,
description, verification/photo tokens, photo rows (including the bytes), contractor match rows, and email copies in the
outbox. Contractor records are kept. Only an anonymous daily counter
(`request_stats`: day, category, count — no PII) survives. Rate-limit buckets older than 48h are also dropped.

- **Primary:** `vercel.json` cron `17 * * * *` calls `/api/cron/purge`, which runs `purgeExpired()` in `src/purge.ts`, up to 200 requests per run.
- **Backup:** if that hour's cron did not run, the next request runs the same purge. Photo bytes are in the database, so deleting the photo rows deletes the files.
- **After purge:** contractor photo links return 410 with "Photos expired after 2 days". Lead emails and the quote form state the 2-day retention.
- **Local test:** `POST /dev/expire?id=<requestId>` (preview only) backdates a request, then `GET /api/cron/purge` deletes it.

## Ratings
Ratings count in ranking only with a citable https `rating_source_url`. The launch seed stores every rating and review count as 0, so nothing is shown. Record one later with `node scripts/set-rating.mjs <id> <rating> <count> <https url> --apply-local` (needs `DATABASE_URL`). `npm run check:predeploy` fails on sample contractors or ratings without a source, and prints the launch rating check.
