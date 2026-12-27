# Technical decisions

## Two deployable applications

The Next.js server runs the live HTTP API and authenticates every private read and write. A second build bundles React, rules, SQL migrations, fictional fixtures, PostgreSQL WebAssembly and screenshots under `public/demo/`. Its repository executes transactions in browser memory. Live network errors surface in the live workspace. Visiting the demo is an explicit navigation.

## Database and identity

PGlite provides PostgreSQL locally without installing a database daemon or Docker. A single Node process owns the on-disk database. Use SQL migrations and parameterized queries. Inventory updates, holds, event records and most workflow notifications share transactions. The hosted API uses a pg pool and advisory-locked migrations. Native PostgreSQL concurrency tests cover independent connections.

Password sign-in avoids SMS costs. The email address is an account identifier. Passwords use salted scrypt with N=32768, r=8 and p=3. Sessions use 32 random bytes, a digest in storage and an eight-hour HTTP-only cookie. HTTPS enables the Secure flag. Registration constrains roles, and operations check ownership inside the transaction. The session and rate-limit tables survive restarts. See [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Infrastructure evaluation

| Option | Free allowance or constraint | Decision |
| --- | --- | --- |
| Existing local machine | Disk and availability depend on its owner | Selected for the persistent live review. No provider account, card, subscription or domain is needed. |
| Cloudflare Pages Free | 500 builds/month, one concurrent build | Preferred optional static demo host. Build once and mirror the artifact on another static server if plans change. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) |
| Workers Free | 100,000 requests/day and 10 ms CPU per invocation | A future thin API is possible. The disk database and current scrypt implementation require a different runtime. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Neon Free | No card required, 100 CU-hours/project/month, 1 GB storage/project, 5 GB egress/project | Selected for the hosted PostgreSQL adapter. Exhaustion and idle compute affect the live service. [Pricing](https://neon.com/pricing) |
| Public OSM raster tiles | Best effort, attribution required, no bulk requests | Explicitly enabled by the viewer. Browser caching and attribution remain enabled. Coordinate radar and listings work independently. [Tile policy](https://operations.osmfoundation.org/policies/tiles/) |

Use free host subdomains and free-only account settings if deployment is authorized. Stop at a billing or card requirement. Retain local runnable copies. Provider pricing and capacity can change.

## Data handling

Private profile addresses are scoped to the owner. A customer chooses what public meeting point to share in a proximity request. Vendors explicitly enable location sharing. Going offline clears coordinates. On authenticated market activity, stale cart positions older than 30 minutes are cleared. Last-seen timestamps and a two-minute stale label distinguish older fixes. The browser can suspend tracking in the background.

Photo uploads have byte, pixel and format bounds. The server decodes and re-encodes JPEG/PNG files before storage. Complaint images are visible to the submitter and the administrative role. Vendor responses and administrative decisions have separate fields. A complaint creates a review record. Suspension is an explicit admin decision with a reason and audit entry.

Market notifications persist in the database. Optional push uses a session-bound subscription and an operator VAPID contact. A generic alert keeps personal details off the lock screen. Foreground requests process pending delivery. Provider/device delivery needs a separate consented test.

## Original references

The team guide dated 23 November 2026 credits Shrestha Chandra and the ThelaLive prototype team. The guide's walking rules, roles, timing and approved-agent flow informed this implementation. The APK archive contained Compose metadata and Android bytecode. Device-level visual parity remains unverified. The web implementation uses original styling and code. The Android app could adopt an authenticated HTTP repository and the same versioned business contracts in a future integration.

## Public browsing and sample boundaries

GET /api/market?view=catalog selects up to 200 fresh, in-stock listings from approved, online, enabled vendors. Vendor display name, area and category are public. Locations are rounded to 0.001 degrees. Cart points older than two minutes are marked last known and excluded after 30 minutes. Guest inventory refreshes every 30 seconds. No session, buyer, address, contact or complaint data is included. Existing authenticated order transactions recheck stock and use conditional decrements. Email verification is checked on the server for holds and visits.

The cart artwork, installation icons and 25 produce illustrations were generated for ThelaLive and packaged locally. Prices, stops and motion in src/ui/sample.ts and Browse.tsx are fictional, loosely inspired by Bengaluru. The 8 pm scenario uses sample discounts and static straight-line distances from a sample starting point. Animated markers illustrate motion, not routing or real GPS. MapLibre uses attributed OpenStreetMap tiles on demand with an accessible vendor list when tiles or WebGL fail. No tile prefetch or offline tile caching. See https://operations.osmfoundation.org/policies/tiles/ for shared tile service limitations.

The service worker caches only a fixed public offline document and local sample illustrations. It never stores API traffic, sign-in documents, credentials, maps or orders. The install control uses the native prompt when offered. Installation depends on the browser and OS. No store distribution or paid service is involved.

The nearby basket compares matching names and units within 1 km of the saved start. It is a per-item comparison, not an optimized travel itinerary. Pickup status refreshes with authenticated snapshots every ten seconds. The countdown is advisory and the server decides expiry. Analytics report completed pickup values and unsold units dated today or earlier. These are stock-risk indicators, not measured waste reduction or payment settlement.
