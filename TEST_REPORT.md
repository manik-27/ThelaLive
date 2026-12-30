# Local test report

## Returning-client offline update

The first mobile release exposed a stale HTTP cache on a returning Pages browser. The worker now requests fresh files on install even if an older response is still considered fresh. A new regression primes the HTTP cache with old content, installs the real generated worker and checks offline content. This and three directory journeys passed after the fix. Only demo-sw.js changed in the generated site. Open online and close older demo tabs to activate an update.

## Mobile shopping release

- Production build including demo, lint and type checks passed. 34 Node tests passed and 15 PostgreSQL checks passed in a separate run of the integration suite, including last-stock concurrency, scheduling, privacy, deduplication, expiry and saved route ownership.
- 23 Chrome journeys passed against isolated local data. Coverage includes anonymous denials, role selection, registration and recovery using local test mail, deals, wishlist and language persistence, scheduled publication, list import, both walking routes, request acceptance, multi-stall cancellation, replay, visit quote, arrival, OTP and feedback. Demo was also tested offline after caching. No live purchases or new external email tests.
- 56 [screenshots](docs/mobile/) cover 360, 390, 412 and 1280 CSS pixels. No horizontal document overflow on those walkthrough screens. Pickup codes masked. Local load smoke recorded 240/240 catalog reads at concurrency 12 and one successful competing reservation plus 31 expected conflicts at concurrency 16, zero errors. This is not a production capacity estimate.
- The ODbL extract contains 2,626 features including 759 road segments, 1,754 building outlines, 74 points of interest and three localities. See [source](demo/map-source.txt). All 12 simulated paths tested against mapped edges. Labels depend on zoom and space.
- Android reference checked statically for OSMDroid, MAPNIK, corridor matching and shopping/walking labels. No verified isolated offline emulator was available. Screenshots are of the web app. Physical installation, real GPS walks, full translation of all messages and background notification delivery are unverified. Older reports below describe earlier releases.


## Pattanagere map preview on preview/vendor-first

Local verification only. The previous build remains available on backup/street-57cab93.

- Build and type check passed. Lint returned zero errors and one existing image optimization advisory.
- 31 tests passed with npm test, including an edge-by-edge comparison of all six routes against the bundled OSM street network and checks of every second in a cart cycle.
- 21 Chrome journeys passed in the final run. A prior run exposed an unavailable second area in the demo planning selector. The updated fixture uses Pattanagere Main Road, including the cold-start planning test.
- Standalone display emulation at 360 and 390 CSS pixels opened /#sign-in, tapped Explore Demo, reloaded offline, dragged the map, zoomed, selected Fatima Fruits, inspected inventory and returned to sign-in. No live API or external requests or geolocation attempts were observed in these journeys.
- The separate static /ThelaLive/ origin passed a Chrome touch-emulation check. After an offline refresh, a two-contact pinch zoomed the map. Selecting Selvi Vegetables produced eight route positions. View stock brought inventory into the viewport. No HTTP requests outside the demo directory were observed. The selected route is illustrative and has not been walked in person.
- [360 px](docs/preview/map360.png), [390 px route](docs/preview/route390.png), [desktop](docs/preview/map1280.png) and [direct sign-in](docs/preview/signin360.png). Visible labels include Pattanagere Main Road, Global Village Road and Global Academy for Learning at applicable zoom levels. Label placement varies with viewport and marker overlap.

No public rollout, native installation, physical Android GPS, production orders or live email delivery checks were performed in this map revision. The PostgreSQL and load results below belong to the previous preview.

## Earlier vendor-first preview on preview/vendor-first

Local only. Earlier release records below remain historical.

| Check | Observed result |
| --- | --- |
| Build, independent demo build and typecheck | Passed |
| Lint | 0 errors, 2 warnings for standalone home navigation and an image preview |
| Unit and integration | 30 passed with npm test, 13 passed with test:postgres |
| Bounded local load | 240/240 catalog reads at parallelism 12, p95 9.40 ms. Last unit at parallelism 16 had one hold and 31 expected conflicts, p95 91.09 ms. Zero unexpected errors. No production capacity inference |
| Chrome | 19/19 passed. Includes guest search through login, blocked tiles, sales and pickup, account security, isolated simulated checkout, movement and offline reload |
| Local static /ThelaLive/ | Direct entry, then offline reload with six vendor pins and a simulated customer. Compared tomatoes, created two cart groups and observed zero HTTP requests outside the static path |
| Layout | Chrome homepage, simulated market and cart at 320, 360, 390, 412 and 1280 CSS pixels. Document width matched each viewport. [Screenshots](docs/preview/) |

The local live-mode preview used a fresh database. Mail checks used test links locally. No external delivery, production changes, physical handset GPS, native install, Android rendering or public deployment was tested for this preview. The supplied APK matched SHA-256 4eed95f7b782fa5e8c9652cbe83eaa10b78f0ff5bb634ce08540030d9d363a24. Static inspection informed four sample stall names. No APK modification or imported executable code.

## Earlier baseline

Run from the repository root using Node 26.15.0 and npm 11.21.3. Chrome must be installed for the Playwright configuration. Browser tests create a fresh temporary on-disk PostgreSQL directory, a generated test-only administrator password, and a server on 127.0.0.1:3198.

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed with two Next image optimization advisories for small inline image previews shared by the standalone React app |
| `npm test` | 18 passed, including verification and recovery tests for each role |
| `npm run build` | Built the standalone demo, statically rendered the public entry and compiled the dynamic market API |
| `npm run test:e2e` | 10 Chrome journeys passed, including three local email link journeys |
| `npm audit` | Zero advisories reported at review time |

## Coverage

- Authenticated session lookup/expiry, password rejection, administrative role restrictions, invalid quantities and cross-vendor isolation.
- Parallel attempts to reserve the last 14 units, maximum active holds, cancellation and expiration, deal price snapshot, wrong pickup code, idempotent completion and completed-sale ratings.
- Complaint privacy, response, review, suspension and appeal. A complaint alone leaves vendor approval intact.
- Corridor boundaries, zero detour and ranking, visible demand threshold, discount cap, time windows, price explanation, incentives and impact assumptions.
- Image decoding/re-encoding, restricted push endpoints, session revocation and a delivery test double. No external push was sent.
- Real HTTP journeys across three account contexts including registration, verification, geolocation permission, stock creation, request and counteroffer, acceptance, completion and complaint resolution.
- List persistence over a page reload and logout. Three-role demo journey with the live API blocked. A separate-origin static-file test verified locale switching, MapLibre canvas, screenshot walkthrough and zero backend calls.
- Demo screenshots were inspected at 390 px mobile and 1280 px desktop widths. The mobile test checks for horizontal overflow. Actual hardware and assistive-technology testing remain open.

See [limitations](KNOWN_LIMITATIONS.md) for integration and security-review boundaries. The local checks are functional verification and dependency screening, not an independent security audit.

## Public verification

Chrome loaded [the GitHub Pages release](https://manik-27.github.io/ThelaLive/) over HTTPS with HTTP 200 at a 390 px viewport. The reviewer created a fictional Rose Street Greens hold, observed the second hold in vendor Pickups and opened the admin Desk. The [walkthrough](https://manik-27.github.io/ThelaLive/walkthrough.html) loaded all three images at original widths 390, 390 and 1280 pixels. The tested Pages release is `a81099f`. The public source repository returned HTTP 200.

The public site runs the browser demo. The persistent API was verified locally in the earlier test run. Public API hosting requires a free persistent Node host or an external database adapter and host accounts.

## Hosted adapter preflight

Native PostgreSQL passed the five transaction and authorization subtests plus the parent suite. The production Next build and type checking passed. Chrome completed the customer, vendor and admin journey through the PostgreSQL adapter locally, including approval, stock, negotiation, pickup and complaint review. The same browser journey passed with the isolated Neon QA branch.

## Public live verification

[Production](https://thelalive.vercel.app/) returned HTTP 200 and the unauthenticated market endpoint returned 401. Chrome used separate sessions for a customer, vendor and administrator. The test covered public registration, approval, simulated browser location, inventory publication, a reservation, incentive negotiation, code-confirmed completion and complaint resolution. A separate connection to Neon main verified an approved vendor, six of seven units remaining, a completed hold, the accepted ₹12 offer and the recorded decision. Temporary test records were removed and zero matching production accounts remained. The independent demo and walkthrough returned HTTP 200.

## Administrator security

A temporary administrator completed the public Chrome journey at mobile width. The site rejected an incorrect current password, accepted an email and password change, allowed sign-in with the updated credentials, reset the password with a saved code, rejected reuse and issued a new set. Database verification found zero active sessions, four code fingerprints and three audit entries for the test account before cleanup. The local integration test covered cross-role denial, invalidation across sessions, replacement, concurrent use and expiry. The temporary account was removed.

## Customer and vendor account security

Chrome on the public site verified both customer and vendor profiles at 390 px. Each journey rejected an incorrect current password, changed email and password, signed in with the new credentials, recovered using a saved code, rejected replay, signed back in and generated fresh codes. Neon readback showed four new fingerprints and zero active sessions per account after reissue. The customer's saved item and the vendor's approved status persisted. The temporary accounts and related records were removed.

Local integration and Chrome tests passed for all three roles. Integration coverage includes disabled accounts, duplicate emails, cross-account code misuse, concurrent recovery attempts and expiry. The separate public demo opened with API requests blocked.

## Email release checks

Native PostgreSQL passed six checks including migration over existing demo accounts. Local tests cover both link expiries, wrong owner and password, replay and concurrent redemption, other outstanding links, old sessions and codes, email changes, failed send cleanup and fallback recovery. The browser suite used local test links captured in a temporary directory with Brevo disabled. It exercised both forms, fragment removal and subsequent sign-in for each role. The independent demo passed with the backend blocked. These results do not establish production inbox delivery.

## Production email verification and recovery

Vercel production build thelalive-o6cmn9ed5 deployed from 63925be. Confirmed migration versions 1 through 4 on Neon. Tested three temporary accounts using distinct aliases of one authorized Gmail inbox. All three verification and three reset emails reached the inbox. Opened each canonical link in Chrome, confirmed removal of the secret from the address bar and observed success. Verified role and email status through the live API.

For each role the old session returned 401, old password 403 and new password 200. New recovery codes worked, reuse returned 403 and subsequent login succeeded. Removed the three test accounts and verified zero matching accounts remained. The administrator count returned to baseline. The public GitHub Pages demo displayed Market, Inventory and Desk with zero API requests. These checks cover one Gmail mailbox and do not establish delivery to other providers.

## Marketplace upgrade

Local application suite passed 19 tests. Native PostgreSQL passed 7 tests, including the public projection and 16 contenders for the last stock. Guest tests reject anonymous holds, unverified holds, admin self-registration and wrong-role sign-in. Twelve concurrent guest catalog requests ran only against a temporary local database. The browser preview at 390 and 1280 pixels had no horizontal document overflow. Verified 25 decoded illustrations, nine sample discounts, ten map buttons, vendor details and the offline sample document. The demo preview ran with API access blocked. Chrome exercised the basket, countdown, analytics filters and role changes. Lint retained two existing image optimization warnings. Production builds and type checking passed.

### Released build 9e6cf01

All 13 Chrome tests passed locally. Vercel deployment thelalive-ey60jsi4h served the role chooser at https://thelalive.vercel.app/. Public Chrome checks opened the guest catalog at mobile and desktop widths. Live inventory returned zero listings. The sample view had 25 decoded illustrations, nine deal listings and ten marker controls. Vendor selection, manifest and an offline navigation passed. GitHub Pages revision 73f6daf served the same illustrated preview at https://manik-27.github.io/ThelaLive/. Its three role views and vendor/admin analytics worked with API requests blocked and zero API calls observed. No new hosted accounts, email sends, real orders or load testing were needed for this release. Credential and link regressions used isolated local fixtures.

### Bounded local load smoke and map fallback

Run `npm run test:load` with loopback port 56439 free. The test starts a disposable native PostgreSQL cluster with synthetic fixtures, a fixed market clock and the application’s four-connection pool. It invokes catalog and transactional command code directly, with no HTTP, external services or production data. Timings include pool waits and exclude cluster setup. Percentiles use nearest rank.

| Operation | Attempts | Parallel limit | Success | Expected conflicts | Unexpected errors | p50 ms | p95 ms | p99 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Public catalog | 240 | 12 | 240 | 0 | 0 | 1.26 | 4.12 | 30.33 | 30.45 |
| Last unit, distinct buyers | 32 | 16 | 1 | 31 | 0 | 4.71 | 13.20 | 13.46 | 13.46 |

The final database contained one hold and zero remaining units. This single small-fixture run does not measure hosted capacity. No production load tests were performed.

Four targeted Chrome journeys passed after the fallback update. Checks covered blocked street tiles, selection, sample motion, offline reload, offline vendor filtering, recovery of the simulated basket through Walking in the demo, guest rejection and isolation of signed-in sample browsing from real list, stock and holds. Native installation on hardware was not tested.

### Public fallback verification

Chrome at 390 × 844 checked Vercel deployment thelalive-ph60hpyw3 and Pages commit b44254e. Each public site returned four HTTP 200 PNG street tiles, reached the decoded OpenStreetMap state and showed ten sample markers. With tile requests blocked, both switched to the fictional schematic. Selecting Mango Lane opened its details and starting playback moved its pin. On Vercel, the install control was visible, an anonymous hold with a synthetic negative product ID returned 401 and reloading the root in browser offline mode showed the interactive diagram. Selecting a stall filtered its catalog. All 26 service worker cache entries matched the public allowlist. The original embedded browser and hardware installation were not tested directly.

## Admin sign-in presentation

Build, typecheck and targeted lint passed. Seven isolated Chrome tests passed covering all roles for email links, credential changes, code redemption and replay rejection, plus recovery visibility across registration and role changes.
Public Chrome checks passed at 390 and 1280 px on thelalive.vercel.app, including switching from Vendor registration to Admin and back to Customer.

## Shopping and planning release

A disposable PGlite run passed 25 tests including account links, recovery fallback, 99 m and 101 m alert boundaries, cooldown, grouped checkout rollback, wrong/replayed/expired codes, fee negotiation, dispute ownership, unique feedback, demand thresholds and forecasting. A separate native PostgreSQL run passed 11 tests including nested cases. Synthetic tests covered a constant series with zero mean absolute error and a rising series where the previous week won with error 7. These are algorithm checks only.

The local bounded smoke used a disposable native database and the catalog query, excluding HTTP and network latency.

| Operation | Attempts | Parallel | Success | Expected conflicts | Unexpected errors | p50 ms | p95 ms | p99 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Public catalog | 240 | 12 | 240 | 0 | 0 | 1.10 | 4.31 | 29.03 |
| Last unit | 32 | 16 | 1 | 31 | 0 | 4.46 | 13.09 | 13.14 |

The last-unit check ended with one hold and zero stock. Type checking and production builds passed. Lint had zero errors and two existing image-element warnings. The Next.js server file trace contained migration 005. Local email checks used captured links. No production load was generated.

All 16 local Chrome journeys passed with one worker. They covered local customer, vendor and administrator sessions, registration constraints, email links, recovery, public Admin link visibility, a signed-in customer checkout and authenticated vendor handoff, wrong code rejection, private case resolution, guest denials, simulated cart separation, offline reload and the three-role independent demo. A separate 390 px signed-in and 1280 px static walkthrough exercised search, vendor detail, Back, quantity, logo, cart and simulated collection with zero practice writes. A screenshot review identified and prompted a header correction for sample pickups.

After correcting the header, the signed-in sample test asserted SAMPLE PICKUPS. That test, the authenticated vendor handoff and the independent visit test all passed again on the rebuilt release.

### Public release checks

The staged Vercel production deployment thelalive-8hww8d745 returned a valid empty catalog before promotion. The public root and catalog then returned HTTP 200. The catalog contained zero live listings. Chrome checked 25 illustrated sample items, the guest cart sign-in prompt, search, vendor detail, Back, and continuation to practice sign-in with the selected product. The initial external check expected the live wording. It passed after asserting the separate practice wording. Anonymous hold and checkout attempts returned 401. Admin registration and recovery remained hidden across role switches at 390 and 1280 px. Customer and vendor controls remained visible. Blocking street tiles showed a labeled fallback with ten markers and selectable moving sample stops. The install control was visible. Offline reload, marker filtering and all 26 public cache entries passed.

The GitHub Pages workflow for d44bb10 succeeded. The published needs.sql matched migration 005 byte for byte. With API requests blocked, Chrome at 390 px completed the independent Needs alert, cart, vendor plan and cold start, private meeting point, fee counteroffer and consent, arrival, wrong and valid code, report, feedback and admin visibility journey. There were zero API requests. At 1280 px the additional sample preview completed a two-unit cart, Back, logo, checkout and simulated collection with zero API writes.

These public checks used no production account mutations or real reservations. Authenticated server workflows ran on isolated local fixtures. No live mail was sent for this upgrade.

## Community and handoff upgrade

Native PostgreSQL passed 13 checks. The correction fixture rejected unauthorized actors and a different vendor’s product, preserved stock after an unavailable substitution, blocked completion during review, accepted exactly one of two simultaneous approvals, retained expiry and restored replacement units on expiry. Weekly tests covered consent, pause, owner restrictions, day selection, same-day suppression and deletion after expiry. The aggregate was hidden at four verified accounts and visible at five.

All 18 Chrome scenarios passed across the main run and targeted reruns. Comparison rows introduced additional stall names and price inputs, so the tests now use the stall heading and new-product form. The isolated live server journey included a generated PNG, vendor upload, customer viewing, proposed correction and vendor approval from ₹64 to ₹30 before incorrect and correct codes. The mobile demo compared ₹42 and ₹26 tomato offers, saved and paused a weekly alert, checked a synthetic stop, edited inventory manually and completed the revised ₹48 pickup with its original code. Tests used simulated recognition denial and a Kannada transcript. No actual microphone or physical handoff was tested.

The local PostgreSQL smoke had 240/240 catalog reads (12 parallel, p50/p95/p99 of 1.25/4.10/28.75 ms) and 32 last-unit attempts (16 parallel, 4.77/13.71/13.74 ms). One succeeded, 31 conflicted as expected and there were zero unexpected errors. No hosted load testing. TypeScript and production build passed, including the standalone demo and server trace for 006-market.sql. Lint had two existing image warnings and zero errors.

The application suite covered 29 cases across the full run and correction rerun. A new gram-to-kilogram assertion exposed a limit on the reference quantity. The fix applies the 100-unit cart cap to the resulting purchasable packs. Both shopping rule checks and all four affected browser journeys passed on the final rebuild.

The staged production catalog returned 200 before promotion. The promoted Vercel catalog returned 200 with zero listings. Public Chrome checks exercised role switching, Admin recovery visibility, install control, guest sample catalog, search and Back, anonymous correction rejection (401) and offline reload. The GitHub Pages workflow succeeded for 5daf04a. Its public JavaScript and migration 006 matched the local files byte for byte. With backend requests blocked, the mobile demo passed weekly controls, price comparison into Cart, synthetic stop suggestions, manual inventory draft, vendor-approved correction, original code completion and admin desk entry. The browser recorded zero demo API calls. No production orders, test accounts or emails were created.
