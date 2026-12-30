# Development status

| Area | Status | Evidence or remaining work |
| --- | --- | --- |
| Vendor-first shopping preview | Local only | Two entry paths, simulated map, separate list and hold, seller groups, pickup and vendor handoff. [Preview images](docs/preview/) |
| Pattanagere street preview | Local only | Offline OSM data, connected street paths, simulated movement, direct sign-in demo shortcut. Backup branch backup/street-57cab93 |
| Preview release | Awaiting design approval | Keep both public URLs, original Android APK and existing production data unchanged. Local baseline c313463, branch preview/vendor-first |
| Email verification and password reset | Verified live | Six delivered links across three temporary accounts. Recovery fallback tested |
| Local sign-in, authorization, admin verification | Tested | Chrome and PostgreSQL integration tests |
| Inventory, holds, pickup, negotiation and complaint review | Tested | Three-account journey, concurrent reservations and stock restoration |
| Walking, pricing, deals, impact and suggestions | Tested | Rule tests with time and geography boundaries |
| Demo role switch, reset, map canvas and localized hold | Tested | Isolated-origin Chrome tests |
| Saved addresses, manual stock changes and in-app inbox | Implemented | Broader device coverage pending |
| Device push and dictation | In progress | Delivery adapter tested with a double. Hardware testing pending |
| Full four-language copy | In progress | Some text remains English |
| Public persistent API | Tested | Vercel Hobby, Neon Free, three-role Chrome journey and independent database readback |
| Cart, timed checkout and visit negotiation | Tested locally | Signed-in fixture, mobile independent demo, SQL rollback and expiry tests |
| Private Needs alerts and area planning | Tested locally | Crossing, cooldown, location freshness, quantity and five-customer privacy threshold |
| Vendor demand plan and evening pricing | Tested locally | Synthetic weekday series, time-ordered error, cold start and server price guards |
| Pickup feedback, reports and warnings | Tested locally | Ownership, review deduplication, private evidence and human moderation |
| Current lot and agreed corrections | Tested locally | Authenticated upload, display, revised price and quantity, substitution, rollback and single completion |
| Weekly alerts and community stops | Tested locally | Opt-in recurrence and pause, active-day deduplication, expiry, threshold and ranking |
| Inventory dictation and price comparison | Tested locally | Simulated voice callbacks, four-language parser, manual entry, pack conversions and mobile cart |
| Android backend integration | Not started | Future client work |

See [test report](TEST_REPORT.md) and [limitations](KNOWN_LIMITATIONS.md).

## Production email release

Released source checkpoint 63925be on Vercel. Migration 004 applied on Neon. Customer, vendor and administrator verification, email reset and code fallback passed. Temporary accounts removed. The existing independent demo passed a three-role check without API access. See TEST_REPORT.md for scope.

## Marketplace upgrade

| Area | Status | Boundary |
| --- | --- | --- |
| Role entry, registration and recovery | Local checks passed | Provisioned admins only |
| Public browsing and sample stalls | Local checks passed | Guest API read-only. Sample rows never reach PostgreSQL |
| Install and offline catalog | Chrome offline reload passed | OS installation not exercised |
| Smart basket, status countdown and reports | Isolated browser checks passed | Simulated demo clock and figures labeled |
| Concurrency | Native PostgreSQL passed | 16 contending requests, isolated cluster |

Published the upgrade to Vercel and GitHub Pages. Both public interfaces passed browser checks. The live catalog was empty at verification. Real-world movement, OS-level installation and live paid transactions were not tested. No billing changes or schema changes in the marketplace upgrade.

## Street map resilience

Guest and sample views show an attributed map when raster tiles decode. A manual diagram switch and automatic fallback cover tile failures, missing WebGL and timeouts. Dotted paths are fictional sample routes only. Real positions are approximate and have no inferred route. The offline homepage after service worker activation contains only the saved fictional catalog and diagram. No street tiles are stored. See TEST_REPORT.md for the isolated load smoke.

## Admin sign-in presentation

Admin selection hides public recovery and registration. Customer and Vendor retain recovery. See the operator guidance in DEPLOYMENT.md. No account, API or schema changes.

## Unreleased shopping work

Local only. Production source remains b462acf and the independent Pages build remains b44254e. No production database changes. Do not publish until the combined upgrade passes. The public source uses a separate noreply commit history. Compare trees and preserve remote history on release.

Implemented locally for review
- Customer cart, quantity controls, grouped transactional checkout, sample checkout isolated in memory, clickable logo, detail back, first-use pickup guide. The isolated Pages workflow uses the real command layer on a fictional local database. Cart contents and displayed codes are in-memory only.
- New holds use 10 minutes when location is unavailable. For fresh shared points and a consented start, use rounded straight-line metres divided by 70, round up to whole minutes (at least one), add three and clamp to 10–30. Client sends coarse start coordinates. Existing stored expiries are unchanged. Grouped vendor holds share a single code. The next marketplace transaction releases expired holds. Email links still have their own 15-minute lifetime.
- Migration 005 adds private daily needs and crossing state, linked visit requests, structured reviews and bilateral case fields. Exact item/unit matches, minimum quantity, at most 120-second-old points and 100 m radius with entry detection and a 30-minute cooldown. Checkout visits currently require one nearby vendor. Meeting text is hidden from that vendor until the customer confirms the fee. Push delivery with the app closed is unverified.
- Admin directory projection remains ID, name, role and disabled state. Passwords are salted scrypt hashes. Authentication material is excluded from marketplace snapshots.

Original checkpoint tasks (historical)
1. Finish combined browser testing of the signed-in, vendor and demo flows including visits, needs, OTP, report responses, warnings, timeouts, decline and feedback. Review location consent, customer code visibility on expiry, checkout retry handling, sample and live separation and demo role changes. Check rate limits and time-based refresh. Update older documents and screenshots that describe the prior release. Recheck all tests and migration packaging before deployment.
2. Finish the requested mobile icon navigation for Home, Search, Cart with badge and Profile, desktop counterpart, accessible active state and role-specific tasks without redundant menus.
3. Build vendor area/date demand planning with actual SKU/unit completed sales, stock and privacy-threshold opt-in demand. Provide cold-start handling, time-ordered evaluation against a naive baseline when enough data exists, ranges and rationale. Require margin/cost and safe fresh stock checks plus vendor confirmation for markdowns. Keep synthetic multi-day history exclusively in the standalone demo.
4. Verify both deployment targets together after previews pass. Keep live accounts intact. No real-world test emails, production load or paid providers.

Paused before combined verification. Last full Chrome run had 13 passes and two failures (vendor flow and role switching). Check existing /tmp/tlce4 and /tmp/tlcu4 rerun logs before resuming. No release.

## Shopping and planning release after d651eeb

The historical pause above is superseded. Application checkpoint fd8442a was built on the existing Vercel project and the staged production catalog returned HTTP 200 before promotion. The live site is [ThelaLive](https://thelalive.vercel.app/). The [independent GitHub Pages demo](https://manik-27.github.io/ThelaLive/) is release d44bb10. Migration 005 is bundled in the server trace and runs transactionally before a successful catalog read. No production sample stock or customer orders were created.

The customer, vendor and administrator workflows passed in isolated Chrome tests and the public independent demo. Public live checks covered entry, catalog availability, guest restrictions, role controls, sample navigation, map fallback and offline behavior. The catalog had no live listings during verification. Real handoff, outdoor GPS, device installation, real forecast accuracy and closed-browser push remain unverified for this release. See TEST_REPORT.md for scope.

## Community and handoff release

Application checkpoint ad24b7a is deployed on Vercel as thelalive-lnvsu7mcb. Pages release 5daf04a is independent. The prior application deployment thelalive-8hww8d745 and Pages commit d44bb10 remain available as rollback references. Migration 006 adds fields and a corrections table. Preserve those records on rollback. The older app cannot enforce pending corrections or weekly schedules, so reconcile outstanding proposals and protect weekly data before reverting.

Public Chrome checks verified the guest and offline live experience and the simulated handoff on Pages. No production listings were available. The authenticated transaction, lot upload and role checks used disposable local fixtures. Physical speech, closed-browser delivery, real street conditions and a real vendor handoff remain unverified.
