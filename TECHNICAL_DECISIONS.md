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

## Checkout, visits and privacy

Migration 005 adds daily needs, crossing state, optional planning area, completed sale area, linked offers, structured feedback and pickup reports. The migration runs under the existing transaction and migration lock. No prior expiry is changed. Each checkout locks the buyer, processes unique products in ID order, conditionally decrements available stock and validates the displayed item, unit, price and duration. Any failure rolls the transaction back. Each vendor group shares one random code. Only its digest persists. Vendor ownership, approval, acceptance, expiry and code are checked under lock. Verification attempts are limited per vendor. A confirmed pickup records a sale without processing payment.

With a consented origin rounded to 0.001 degrees and an available destination (cart ping at most two minutes old), round straight-line metres, divide by 70 and round up to minutes, minimum one. Add three minutes and clamp to 10–30. Without both points the hold is ten minutes. One-vendor visits require a walking estimate below 30 minutes. Quote negotiation consumes hold time. Only the agreed vendor may see the customer's meeting description after customer confirmation and before closure. The vendor marks arrival before verifying the code. Expiry releases stock on the next catalog read or authenticated market operation.

Needs use a separate opt-in private point, exact item/unit, minimum quantity, a fresh online vendor within 100 m and entry detection with a 30-minute cooldown. The next cleanup after midnight IST deletes expired needs. Area planning uses a separately volunteered area name, never coordinates. Approved vendors see totals for their area with at least five distinct enabled, verified customers per item and unit. Private list contents are excluded.

## Vendor planning

The next seven dates including today use completed units by SKU and recorded area. Look back 42 completed IST days. From first sale count missing days as zero. Require at least 21 days spanning seven selling days. From day 15 predict each completed day using only earlier matching weekdays (up to three), compare mean absolute error with the previous week, and select the lower-error method. The range uses one selected mean error on either side, rounded outward and floored at zero. This is descriptive uncertainty, not a probability interval. Subtract today's completed units for today's target and usable stock for the additional quantity. The demo adds 35 synthetic days only to its in-memory vendor view.

The evening markdown suggests 40% when remaining units exceed today's sold units, otherwise 30%, capped by the vendor limit, a 50% ceiling and a price floor of unit cost divided by one minus gross margin, rounded up. The server checks positive inventory, date, ownership, price, approval, safety attestation and margin constraints. A vendor must inspect freshness and explicitly approve. Nothing changes automatically.

## Lot updates, corrections and comparison

Migration 006 is additive. The current photo replaces the prior picture on a listing. The vendor supplies an IST timestamp within the past week. The live API decodes and re-encodes the photo. Neither photo nor timestamp constitutes inspection or proof of freshness.

For an accepted, unexpired hold, the customer selects a same-vendor listing, quantity and integer rupee unit price. A partial unique index allows one pending proposal per line. Completion checks the entire group for pending proposals. Only the approved owning vendor may accept a specific proposal. The transaction locks the hold, locks old and replacement stock in product order, returns old units, conditionally removes fresh replacement units and updates the held line. Failure rolls the transaction back. Approval records old and new terms in the audit log. Neither code, visit fee nor expiry changes. Cancellation or expiry releases the currently held item on the next market operation. No payment is processed.

Comparison matches normalized names and compatible units, including grams, kg and labeled packs. Only whole purchasable quantities within stock and the per-line limit qualify. Pickup totals use current unit prices including applicable discounts. Visit fees appear separately on linked quotes and agreements. Location estimates use available shared positions.

## Weekly opt-in and area demand

With no weekdays selected, an alert expires at the end of the IST day. A repeat schedule retains the private point through an inclusive date up to 90 days ahead. Pausing suppresses matching and planning. Removing deletes it. Matching uses the existing 100 m fresh-stock conditions, daily crossing state and 30-minute cooldown. A new matching day can notify again. No recurring orders or scheduler were introduced.

An approved vendor can see a suggested stop only for an approved operating area and a group of at least five distinct verified, enabled customers opting into the same item, unit, area and time preference on an active day. Each suggestion independently divides available fresh matching units by requested units, capped at 100%. This ranks stock fit and cannot predict travel or sales. The local sales plan retains its own area aggregate threshold. No buyer IDs, home points or labels enter the shared totals. The independent demo adds two synthetic examples to the vendor view only.

## Vendor-first local preview

Keep the project homepage and the résumé's static directory URL separate. The homepage offers a guest catalog and an explicit demo link. The static index opens the simulated customer directly, with local role switching. Both use the same directory, cart and hold rules. The static app runs a fresh in-memory PostgreSQL-compatible database from bundled SQL. It does not depend on a live session.

The scoped demo worker caches a content-versioned build list, including the database runtime, map worker, local illustrations and schema. A successful first download is required. Cache eviction can require a new download. It never caches real orders, authentication or remote map tiles. Refresh resets sample transactions even when offline.

The guest catalog retains the existing public limit of 200 current in-stock listings. A windowed minimum listing ID groups stalls without returning account IDs. This grouping can change when inventory sells out. A larger catalog will need pagination by stall. Public positions are rounded to three decimal places. Moving vendors have a last-known status after two minutes and drop out of the public feed after 30 minutes. Live OpenStreetMap tiles require network access and coverage. An unavailable basemap falls back to relative positions and a seller list. Live connecting lines and walk times are estimates without turn-by-turn routing or building guarantees. The demo uses a separate local street network.

Walking matches use a saved segment with an 80 m corridor on either side and a 200 m lookahead. Seller substitutions require buyer confirmation. Evening suggestions use freshness, remaining stock, sales and vendor price constraints with manual approval. Estimated impact counts completed pickup groups once. Each assumes 35 g less plastic and 0.6 × 4 km × 0.045 kg CO₂/km avoided. These assumptions are illustrative. None of these rules uses a paid service.

### Pattanagere street preview

The standalone walkthrough uses [OpenStreetMap data](demo/map-source.txt) downloaded on 30 December 2026 UTC. The same dataset ships in the app-hosted demo. The initial view covers the junction of Pattanagere Main Road and Global Village Road in Bengaluru. OSM contributors supply the real geometry. The sample shopper, sellers and activity are fictional. MapLibre renders the vector data with local fonts. No raster tiles or remote routing calls are needed. If WebGL or decompression is unavailable the demo offers the inventory list with an explicit error.

The [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) applies to the derived database. Keep the attribution visible and distribute the [compressed GeoJSON](demo/pattanagere.geojson.gz), [street paths](demo/tracks.json) and [source notice](demo/map-source.txt) together. This notice includes the exact query and raw XML digest. Rebuild from the repo root using `python3 scripts/pattanagere.py /path/to/extract.osm` with the same input, then run `npm run demo:build`. Updated OSM node IDs or topology require checking the selected stops. This is a single bounded extract. Retained ways may cross the query boundary. No contributor identities, house numbers or private address tags are included.

The 98,247-byte compressed layer contains 2,549 features. Of 759 linear features, 72 are major road segments, 350 local street segments and 337 smaller lanes, paths and service ways. Area features comprise 1,754 building footprints, 15 water polygons, 11 education sites and 10 parks. Counts reflect selected complete ways, not unique roads or full building coverage.

Six routes start at the same simulated customer point. Dijkstra's algorithm selects edges between consecutive OSM nodes in a street subset, excluding explicit private or no-access ways and foot prohibitions. Three carts travel back and forth along the final 30 metres of their paths. The view updates every two seconds and trims the path at the current simulated cart. The route is illustrative. Graph connectivity does not establish safe pedestrian access, current openings or legal rights of way. The cart and reservation timer still use the existing approximate distance rule.
