# Local test report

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
