# Development status

| Area | Status | Evidence or remaining work |
| --- | --- | --- |
| Email verification and password reset | Verified live | Six delivered links across three temporary accounts. Recovery fallback tested |
| Local sign-in, authorization, admin verification | Tested | Chrome and PostgreSQL integration tests |
| Inventory, holds, pickup, negotiation and complaint review | Tested | Three-account journey, concurrent reservations and stock restoration |
| Walking, pricing, deals, impact and suggestions | Tested | Rule tests with time and geography boundaries |
| Demo role switch, reset, map canvas and localized hold | Tested | Isolated-origin Chrome tests |
| Saved addresses, manual stock changes and in-app inbox | Implemented | Broader device coverage pending |
| Device push and dictation | In progress | Delivery adapter tested with a double. Hardware testing pending |
| Full four-language copy | In progress | Some text remains English |
| Public persistent API | Tested | Vercel Hobby, Neon Free, three-role Chrome journey and independent database readback |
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
