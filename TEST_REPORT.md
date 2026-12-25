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
