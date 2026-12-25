# Technical decisions

## Two deployable applications

The Next.js server runs the live HTTP API and authenticates every private read and write. A second build bundles React, rules, SQL migrations, fictional fixtures, PostgreSQL WebAssembly and screenshots under `public/demo/`. Its repository executes transactions in browser memory. Live network errors surface in the live workspace. Visiting the demo is an explicit navigation.

## Database and identity

PGlite provides PostgreSQL locally without installing a database daemon or Docker. A single Node process owns the on-disk database. Use SQL migrations and parameterized queries. Inventory updates, holds, event records and most workflow notifications share transactions. For a horizontally scaled API, implement a pooled PostgreSQL adapter for the transaction interface and repeat the concurrency suite across independent connections.

Password sign-in avoids SMS costs. The email address is an account identifier. Passwords use salted scrypt with N=32768, r=8 and p=3. Sessions use 32 random bytes, a digest in storage and an eight-hour HTTP-only cookie. HTTPS enables the Secure flag. Registration constrains roles, and operations check ownership inside the transaction. The session and rate-limit tables survive restarts. See [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Infrastructure evaluation

| Option | Free allowance or constraint | Decision |
| --- | --- | --- |
| Existing local machine | Disk and availability depend on its owner | Selected for the persistent live review. No provider account, card, subscription or domain is needed. |
| Cloudflare Pages Free | 500 builds/month, one concurrent build | Preferred optional static demo host. Build once and mirror the artifact on another static server if plans change. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) |
| Workers Free | 100,000 requests/day and 10 ms CPU per invocation | A future thin API is possible. The disk database and current scrypt implementation require a different runtime. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Neon Free | No card required, 100 CU-hours/project/month, 1 GB storage/project, 5 GB egress/project | Candidate for a future hosted PostgreSQL adapter. Exhaustion and idle compute affect the live service. [Pricing](https://neon.com/pricing) |
| Public OSM raster tiles | Best effort, attribution required, no bulk requests | Explicitly enabled by the viewer. Browser caching and attribution remain enabled. Coordinate radar and listings work independently. [Tile policy](https://operations.osmfoundation.org/policies/tiles/) |

Use free host subdomains and free-only account settings if deployment is authorized. Stop at a billing or card requirement. Retain local runnable copies. Provider pricing and capacity can change.

## Data handling

Private profile addresses are scoped to the owner. A customer chooses what public meeting point to share in a proximity request. Vendors explicitly enable location sharing. Going offline clears coordinates. On authenticated market activity, stale cart positions older than 30 minutes are cleared. Last-seen timestamps and a two-minute stale label distinguish older fixes. The browser can suspend tracking in the background.

Photo uploads have byte, pixel and format bounds. The server decodes and re-encodes JPEG/PNG files before storage. Complaint images are visible to the submitter and the administrative role. Vendor responses and administrative decisions have separate fields. A complaint creates a review record. Suspension is an explicit admin decision with a reason and audit entry.

Market notifications persist in the database. Optional push uses a session-bound subscription and an operator VAPID contact. A generic alert keeps personal details off the lock screen. Foreground requests process pending delivery. Provider/device delivery needs a separate consented test.

## Original references

The team guide dated 23 November 2026 credits Shrestha Chandra and the ThelaLive prototype team. The guide's walking rules, roles, timing and approved-agent flow informed this implementation. The APK archive contained Compose metadata and Android bytecode. Device-level visual parity remains unverified. The web implementation uses original styling and code. The Android app could adopt an authenticated HTTP repository and the same versioned business contracts in a future integration.
