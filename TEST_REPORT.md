# Local test report

Run from the repository root using Node 26.15.0 and npm 11.21.3. Chrome must be installed for the Playwright configuration. Browser tests create a fresh temporary on-disk PostgreSQL directory, a generated test-only administrator password, and a server on 127.0.0.1:3198.

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed with two Next image optimization advisories for small inline image previews shared by the standalone React app |
| `npm test` | 12 reported passes, including the PostgreSQL suite and its five subtests |
| `npm run build` | Built the standalone demo, statically rendered the public entry and compiled the dynamic market API |
| `npm run test:e2e` | Four Chrome journeys passed |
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
