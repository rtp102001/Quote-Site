# E2E results

Run: Sun Nov 01 2026 08:53:26 GMT-0500 (Eastern Standard Time)
Base: http://127.0.0.1:8799

- PASS submit -> 202 {"ok":true,"requestId":"a353b2a6-9895-4aa7-a019-e78866ccca2a","status":"pending_verification"}
- PASS 0 photos rejected -> 400
- PASS out-of-county ZIP 27601 rejected with friendly message -> 400
- PASS verification email rendered in mock outbox
- PASS verify -> exactly 10 contractors selected
- PASS 10 contractor lead emails rendered
- PASS leads go to SAMPLE @example.com contractors, reply-to homeowner
- PASS photo link serves image -> 200
- PASS photo link with bad token is 404
- PASS homeowner confirmation rendered
- PASS second verify click does not resend
- PASS 4th submission from same email rate-limited -> 429
- PASS /privacy -> 200, no rating claims
- PASS /sitemap.xml -> 200, no rating claims
- PASS /robots.txt -> 200, no rating claims
- PASS /llms.txt -> 200, no rating claims
- PASS /roofing -> 200, no rating claims
- PASS /septic-plumbing -> 200, no rating claims
- PASS /smithfield -> 200, no rating claims
- PASS /archer-lodge -> 200, no rating claims
- PASS home has FAQPage schema + canonical, no aggregateRating

## Top 10 selected (Septic & Plumbing, ZIP 27542 Kenly, Johnston County)

| # | Business | Rating | Reviews | Miles | Score |
|---|---|---|---|---|---|
| 1 | SAMPLE: Kenly Septic & Plumbing | 0 | 0 | 0 | 1 |
| 2 | SAMPLE: Micro Septic & Plumbing | 0 | 0 | 5 | 0.9009 |
| 3 | SAMPLE: Pine Level Septic & Plumbing | 0 | 0 | 8.8 | 0.8234 |
| 4 | SAMPLE: Princeton Septic & Plumbing | 0 | 0 | 9.1 | 0.8172 |
| 5 | SAMPLE: Selma Septic & Plumbing | 0 | 0 | 9.9 | 0.8028 |
| 6 | SAMPLE: Pikeville Septic & Plumbing | 0 | 0 | 10.5 | 0.7892 |
| 7 | SAMPLE: Wilson's Mills Septic & Plumbing | 0 | 0 | 12.8 | 0.7436 |
| 8 | SAMPLE: Smithfield Septic & Plumbing | 0 | 0 | 13.5 | 0.7304 |
| 9 | SAMPLE: Wilson Septic & Plumbing | 0 | 0 | 14.6 | 0.7077 |
| 10 | SAMPLE: Clayton / Archer Lodge Septic & Plumbing | 0 | 0 | 15.1 | 0.6988 |

## Sample rendered lead email (text)

```
Subject: New Septic & Plumbing quote request near 27542
To: sample.septic_plumbing.07@example.com
Reply-To: e2e+1793541205640@example.com

New Septic & Plumbing request near 27542 (~15.1 mi)

Name: E2E Homeowner
Email: e2e+1793541205640@example.com
Phone: (919) 555-0199
ZIP: 27542

Septic alarm is going off and the yard is soggy near the tank.

Photos (links expire after 2 days):
http://127.0.0.1:8799/photos/a353b2a6-9895-4aa7-a019-e78866ccca2a/1?t=8rrmFGBfZ3IpEHOfMS5Qhp1Pml0xv1XSUz-M2C98qcI
http://127.0.0.1:8799/photos/a353b2a6-9895-4aa7-a019-e78866ccca2a/2?t=8rrmFGBfZ3IpEHOfMS5Qhp1Pml0xv1XSUz-M2C98qcI
http://127.0.0.1:8799/photos/a353b2a6-9895-4aa7-a019-e78866ccca2a/3?t=8rrmFGBfZ3IpEHOfMS5Qhp1Pml0xv1XSUz-M2C98qcI

Please contact the homeowner directly.
```
