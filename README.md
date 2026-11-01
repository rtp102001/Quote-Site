# QuoteLocal — Johnston County, NC (MVP)

Homeowners in **Johnston County, NC only** describe a job, upload 1–5 photos, confirm their email, and the request goes to the
**top 10 contractors** for that service near their ZIP. Contractors contact the homeowner directly.
No payments, no project management.

Categories: Landscaping, HVAC, Roofing, Septic & Plumbing, Electrical.

> **Status: local only.** Not deployed. Seed contractors are **SAMPLE / FAKE** (names start with `SAMPLE:`,
> emails `@example.com`, phones `555…`). Email is a console/mock sender locally. Nothing is sent.

## Stack
Cloudflare Workers (TypeScript) · D1 (data) · R2 (photos) · Turnstile (bot check, test keys locally) ·
D1 rate limits per IP and email · email behind `EmailSender` (`console` mock, `resend`, `cloudflare`).

## Layout
```
src/index.ts        Worker router: form, /api/quote, /verify, contractor sign-up, /photos, /dev/outbox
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
scripts/e2e.mjs     End-to-end test against wrangler dev → writes E2E_RESULTS.md
migrations/0001_init.sql    D1 schema
test/*.test.ts      Vitest unit tests
```

## Run locally
```bash
npm install
npm run db:reset        # local D1: apply migrations + load SAMPLE seed
npm run dev             # wrangler dev on http://127.0.0.1:8787
# in another terminal:
npm run e2e             # end-to-end submission, verify, top-10 check
npm test                # unit tests
```
- Form: http://127.0.0.1:8787/ · Contractor sign-up: /contractors/signup
- Mock outbox (dev only): http://127.0.0.1:8787/dev/outbox (click a subject to see the rendered email)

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
   photos to R2 → request saved `pending` → verification email (token stored as SHA-256 hash).
2. `GET /verify?token=…`: atomically marks the request `notified`, ranks contractors, emails the top 10
   (reply-to = homeowner, photo links are tokenized), and sends the homeowner a confirmation. Re-clicks don't resend.

## Ranking
Only contractors in the category whose service radius covers the homeowner's ZIP (and ≤ 50 mi) are eligible.
```
rating    = ((rating*n + 4.0*10) / (n + 10)) / 5      # Bayesian: few reviews pull toward 4.0
volume    = min(1, log10(1+n) / log10(501))
proximity = max(0, 1 - miles/50)
score     = 0.50*rating + 0.20*volume + 0.30*proximity  # top 10 by score
```
New sign-ups start at 0 reviews, so they rank low until a real ratings source is wired in.

## Before deploying (not done)
- **Cloudflare:** create the D1 database (put its real `database_id` in `wrangler.toml`), R2 bucket `quotelocal-photos`,
  a Turnstile widget (real site key; secret via `wrangler secret put TURNSTILE_SECRET_KEY`), apply migrations `--remote`.
  Do **not** load `seed/contractors.sql` in production.
- **Email:** set `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` secret (or `cloudflare` + URL/token), verified sender domain,
  SPF/DKIM, `EMAIL_FROM`. Set `ENVIRONMENT=production` (disables /dev/outbox) and `PUBLIC_BASE_URL`.
- **Contractor data:** a real NC source (sign-ups + vetting, licensing board lookup, or a ratings API such as Google Places)
  and a consent/opt-out process before emailing contractors.
- **Domain/brand:** pick a name and domain; add privacy policy/terms.
- **GitHub:** sign in on the box to push to `rtp102001/Quote-Site`.

## Data retention (2 days)

Every homeowner request is **hard-deleted 48 hours after it is submitted**: contact info, ZIP,
description, verification/photo tokens, photo rows, contractor match rows, email copies in the dev
outbox, and the photos in R2. Contractor records are kept. Only an anonymous daily counter
(`request_stats`: day, category, count — no PII) survives. Rate-limit buckets older than 48h are also dropped.

- **Primary:** hourly Cron Trigger (`17 * * * *` in `wrangler.toml`) runs `purgeExpired()` in
  `src/purge.ts`, up to 200 requests per run. If the `PHOTOS` R2 binding is missing it still purges D1.
- **After purge:** contractor photo links return 410 with "Photos expired after 2 days". Lead emails and
  the quote form state the 2-day retention.
- **Backup (apply once R2 is enabled):** a bucket lifecycle rule that deletes objects after 2 days:

  ```sh
  npx wrangler r2 bucket lifecycle add quotelocal-photos purge-2d requests/ --expire-days 2
  npx wrangler r2 bucket lifecycle list quotelocal-photos
  ```
  (Or Dashboard → R2 → quotelocal-photos → Settings → Object lifecycle rules → delete after 2 days.)
- **Deploy note:** apply `migrations/0002_retention.sql` remotely (`wrangler d1 migrations apply quotelocal --remote`) before deploying.
- **Local test:** `curl http://127.0.0.1:8787/cdn-cgi/handler/scheduled` triggers the purge under `wrangler dev`.
  For e2e run dev with `--var PUBLIC_BASE_URL:http://127.0.0.1:8787` (the toml now points at workers.dev).

**Free-tier cost:** Cron Triggers are free (5 per account on the free plan; this uses 1). 24 runs/day × ~8
D1 queries each = ~200 queries/day, against 5M rows read and 100k rows written per day. Even at 100
requests/day the purge writes roughly 1,000 rows a day. R2 deletes are free class-A-exempt operations.

## Ratings
Ratings count in ranking (and appear in data) only with a citable https `rating_source_url` (migration 0003). Record one locally with `node scripts/set-rating.mjs <id> <rating> <count> <https url> --apply-local`. `npm run check:predeploy` fails on sample contractors or ratings without a source.
