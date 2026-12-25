# ThelaLive 2.0

Reserve fresh produce from a mobile cart or neighbourhood shop, meet the seller and pay directly. The customer, vendor and administrative workspaces share inventory, reservations, proximity offers and moderation decisions.

[Open the live marketplace](https://thelalive.vercel.app/) · [Explore the fictional market](https://manik-27.github.io/ThelaLive/) · [Screenshot walkthrough](https://manik-27.github.io/ThelaLive/walkthrough.html)

## Run locally

Use Node 26 and npm 11. The verified development machine has Node 26.15.0, npm 11.21.3, Git 2.50.1 and Google Chrome. The application creates its PostgreSQL database on first use.

```sh
git clone https://github.com/manik-27/ThelaLive.git
cd ThelaLive
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [the local marketplace](http://127.0.0.1:3000) to create a customer or vendor account. For live administration, create a separate customer account, stop the server, run `npm run admin -- your-account@example.org`, restart and sign in again. Use the same data directory for both processes. The local operator can grant this role. Public registration offers customer and vendor roles.

## Administrator security

Sign in and choose **Profile → Administrator security**. Enter the current password and confirm each new value. Leave both fields for an unchanged value empty. Select **Update credentials** or, with all new values empty, **Generate recovery codes only**. Either action signs out every device and replaces previous recovery codes. Store the four codes privately before leaving the screen. Update your password manager separately.

To reset a forgotten administrator password, choose **Recover administrator account** on the sign-in screen. Enter the current sign-in email, one unused recovery code and the new password twice. A successful reset invalidates the full set and signs out all devices. Sign back in and generate a new set. Codes expire after 365 days. Email serves as a sign-in identifier. Recovery requires advance enrollment and possession of a code.

## Explore without registration

Open [the fictional evening market](http://127.0.0.1:3000/demo/index.html). The role selector switches among customer, vendor and admin. The demo runs PostgreSQL in browser memory and starts at 19:45 IST with sample stock, a hold, two vendors and an open complaint. Refresh or select **Reset demo** to start again.

To run just the static artifact, including the screenshot walkthrough, use a static HTTP server. For example, with Python 3 installed:

```sh
npm run demo:build
python3 -m http.server 8080 --bind 127.0.0.1 --directory public/demo
```

Open [the independent demo](http://127.0.0.1:8080/). Serve its directory over HTTP locally or HTTPS when hosted. JavaScript modules and WebAssembly require the server to send the correct media types.

## Project layout

| Directory | Responsibility |
| --- | --- |
| `src/app` | Next.js entry and same-origin HTTP API |
| `src/ui` | Customer, vendor and admin views, localization, map and input components |
| `src/market` | Repository contract, scoped snapshots, transactional actions and pure business rules |
| `src/server` | Disk database, credentials, sessions, photo processing and optional push delivery |
| `db` | Ordered PostgreSQL migrations |
| `demo` | Fictional fixtures, browser-only entry and standalone walkthrough |
| `scripts` | Static build and local admin provisioning |
| `tests` | Rules, PostgreSQL integration and Chrome end-to-end tests |
| `docs/screenshots` | Review images generated from the demo |

Start a review with [REVIEW_PACKET.md](REVIEW_PACKET.md). See [deployment](DEPLOYMENT.md), [technical decisions](TECHNICAL_DECISIONS.md), [product specification](PRODUCT_SPECIFICATION.md), [test report](TEST_REPORT.md) and [limitations](KNOWN_LIMITATIONS.md).
