# E2E results

Run: Wed Dec 16 2026 02:46:49 GMT+0000 (Coordinated Universal Time)
Base: http://127.0.0.1:8787

- PASS submit -> 202 {"ok":true,"requestId":"ed58e023-3813-4d76-b7d0-6cacc6ed470d","status":"pending_verification"}
- PASS 0 photos rejected -> 400
- PASS out-of-county ZIP 27601 rejected with friendly message -> 400
- PASS verification email rendered in mock outbox
- PASS verify -> 10 contractors selected, ranked by distance
- PASS 10 contractor lead emails rendered
- PASS leads go to seeded contractors, reply-to homeowner, nothing sent
- PASS contractors ranked by distance 13.5, 13.5, 19, 19, 19, 19, 19.9, 28, 28, 28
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
- PASS contact email is off the home page
- PASS admin as local owner -> 200
- PASS admin without a real sign-in -> 401
- PASS backdated request for purge -> 200
- PASS purge deleted request and photos -> {"ok":true,"requests":1,"photos":3,"storageDeleted":3,"storageSkipped":false}
- PASS purged photo link -> 410

## Top 10 selected (Septic & Plumbing, ZIP 27542 Kenly, Johnston County)

| # | Business | Rating | Reviews | Miles | Score |
|---|---|---|---|---|---|
| 1 | Zoom Drain Smithfield | 0 | 0 | 13.5 | 0.7304 |
| 2 | Abel Septic Tank Cleaning | 0 | 0 | 13.5 | 0.7304 |
| 3 | Jim's Septic Solutions, LLC | 0 | 0 | 19 | 0.6197 |
| 4 | Neuse River Septic Tank Pumping | 0 | 0 | 19 | 0.6197 |
| 5 | JoCo Plumbing NC | 0 | 0 | 19 | 0.6197 |
| 6 | Balos Plumbing LLC | 0 | 0 | 19 | 0.6197 |
| 7 | C & M Plumbing & Septic Tanks | 0 | 0 | 19.9 | 0.6026 |
| 8 | Seabound Septic Services & Waste Management | 0 | 0 | 28 | 0.4393 |
| 9 | J&J Septic Services | 0 | 0 | 28 | 0.4393 |
| 10 | Hardison Services | 0 | 0 | 28 | 0.4393 |

## Sample rendered lead email (text)

```
Subject: New Septic & Plumbing quote request near 27542
To: noemail+real_septic_plumbing_09@quotelocal.invalid
Reply-To: e2e+1797389209149@example.com

New Septic & Plumbing request near 27542 (~28 mi)

Name: E2E Homeowner
Email: e2e+1797389209149@example.com
Phone: (919) 555-0199
ZIP: 27542

Septic alarm is going off and the yard is soggy near the tank.

Photos (links expire after 2 days):
http://localhost:8787/photos/ed58e023-3813-4d76-b7d0-6cacc6ed470d/1?t=Gkh_54U3RYusIoqFW9xCUi8H5jXK6JKZ6yxvzkXi4mg
http://localhost:8787/photos/ed58e023-3813-4d76-b7d0-6cacc6ed470d/2?t=Gkh_54U3RYusIoqFW9xCUi8H5jXK6JKZ6yxvzkXi4mg
http://localhost:8787/photos/ed58e023-3813-4d76-b7d0-6cacc6ed470d/3?t=Gkh_54U3RYusIoqFW9xCUi8H5jXK6JKZ6yxvzkXi4mg

Please contact the homeowner directly.
```
