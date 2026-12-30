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

## Account security

Sign in and choose **Profile → Account security**. Enter the current password and confirm each new value. Leave both fields for an unchanged value empty. Select **Update credentials** or, with all new values empty, **Generate recovery codes only**. Either action signs out every device and replaces previous recovery codes. Store the four codes privately before leaving the screen. Update your password manager separately.

For all three roles, open **Profile → Send verification link** if your address is unverified. Open the link within 15 minutes and enter your current password on https://thelalive.vercel.app/. Verify again after changing your email.

For a forgotten password, choose **Recover account → Email reset link** and use your verified address. The single-use link lasts 15 minutes. If email is unavailable or your address is unverified, use the recovery form with your sign-in email, a saved code and the new password twice. Codes expire after 365 days. Either reset signs out every device and invalidates the old codes. Sign back in and generate fresh codes.

## Explore without registration

Open [the fictional evening market](http://127.0.0.1:3000/demo/index.html). On mobile, open Menu. The role selector switches among customer, vendor and admin. The demo runs PostgreSQL in browser memory and starts at 19:45 IST with sample stock, a hold, six vendors and an open complaint. Refresh or select **Reset demo** to start again.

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

## Market entry and installation

The [direct sign-in screen](http://127.0.0.1:3000/#sign-in) also has Explore Demo. Use Menu → Live sign in to return from the app-hosted walkthrough. Choose Customer, Vendor or Admin before sign-in. Only customers and vendors can register. Vendors still need review. Administrators are provisioned by the owner. Verify your email in Profile before requesting visits or reserving. Live Marketplace opens the public catalog as a guest. A live item can carry its name through sign-in for a fresh search. It never reserves automatically.

Explore Demo opens the same simulated customer walkthrough as the independent site. The independent site starts directly in Market without setup or location permission. Six fictional stalls have 22 sample inventory lines including sold-out stock. Its clock starts on 25 December 2026 at 19:45 IST. The map covers real streets around Pattanagere Main Road and Global Village Road in Bengaluru. Six sample sellers, three moving carts among them, and the customer are simulated. Tap a pin to fit the estimated street walk, then View stock. The route follows mapped roads. Check actual crossings and access independently. [Map data and license](demo/map-source.txt). The browser keeps sample orders in memory. Refresh resets them.

Choose Install ThelaLive app for the browser prompt or device instructions. After successful caching, the offline homepage offers a saved sample catalog and a link to the interactive demo. Rebuild the saved catalog with `npx tsx scripts/offline.ts` and bump the version in public/market-sw.js after changing its data. Run `npm run demo:build` to regenerate the separate offline walkthrough. Authentication, real orders and live stock require connectivity.

## Shopping and collection

Use Home or the logo to start a new search. Choose Shop by Vendor for one stall’s inventory or Shop by Item to compare stalls. Save to shopping list records intent only. Add to Cart lets you review quantities before confirming a hold. Each additional vendor means another pickup. Other sellers lets you confirm a swap. Use Back to keep the previous results. Review each vendor subtotal and timer. Stock is held together for the entire cart or the transaction fails. Save each vendor’s code before refreshing. Check Pickups for status, countdown and cancellation. Pay directly at collection and share the code only after checking the goods. Leave feedback if you wish.

For a visit, choose a single nearby vendor, estimate the walk in Cart and enter a safe public meeting point. Review the final fee in Requests. The vendor sees the description after you confirm. The timer continues during negotiation. A vendor can decline. Use Needs for opt-in stock alerts near a private point today. Keep the app open to see updates.

In the [independent demo](https://manik-27.github.io/ThelaLive/), try Tomatoes from Rose Street Greens. Save the pickup code and change Demo role to Vendor. Select the matching Demo stall and open Pickups. On mobile these controls are under Menu. Switch back to Customer to confirm a quote or read a code. Reset demo clears the session.

## Fresh stock and community tools

- **Customer** — Open Needs to choose quantity, repeat days and an end date for a private 100 m alert. Leave days blank for today. Pause, resume or remove it at any time. Enter only a neighbourhood for optional planning. The selected time is a planning preference. Alerts cover the entire selected day.
- **Market** — Open Compare pickup prices on a listing. In the independent demo, compare Metro Road Kirana tomatoes with Rose Street Greens. Choosing the other stall sets its quantity in the cart. Review the cart before confirming. Visit quotes and accepted fees belong to a specific pickup.
- **At handoff** — In Pickups, inspect an accepted item before giving the code. Propose a substitution or corrected quantity and unit price. The vendor must agree in Pickups. Withdraw or decline to keep the original terms. The timer continues throughout.
- **Vendor** — Open Suggested stops for community demand or Add product for an editable inventory draft. Say or type “Tomatoes 5 kg 40”, “टमाटर ५ किलो ४०”, “ಟೊಮೇಟೊ ೫ ಕೆಜಿ ೪೦” or “தக்காளி ௫ கிலோ ௪௦”. Check all fields and select Add product to publish. For existing products use Current lot photo and time. Publish only a produce photo you own without people or private details.
