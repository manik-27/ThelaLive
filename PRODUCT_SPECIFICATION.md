# ThelaLive 2.0 product specification

A customer meets a cart or a stationary shop, inspects goods and pays the vendor directly. A reservation commits inventory. A completed pickup records the sale. Item prices and proximity incentives are displayed separately.

| Original Android screens | Web workflow |
| --- | --- |
| 1–4 Splash, language, OTP, role and shop setup | Immediate sign-in or demo entry, four languages, password registration and a vendor verification application |
| 5–8 Radar, detail, search and hold confirmation | Opt-in map, vendor and product listings, unit prices, stock, freshness, rating, search and one-time pickup code |
| 9–11 Shopping list, Walking and Basket Agent | Persist list items and one straight walking segment. Rank available items from the list and alternatives to active holds. Each proposed hold requires customer action. |
| 12–14 Sunset Deals, Impact and Profile | Filter the market by active deals, see impact under Pickups, maintain account name and saved addresses |
| 15–18 Go Live, stock grid, voice listing and My Stock | Verification, foreground geolocation, cart/shop availability, stock lots, optional on-device name dictation and vendor-controlled prices |
| 19–22 Holds, Zero-Waste Agent, Publish Sunset Deal and Today summary | Accept, reject or complete pickup, inspect remaining shelf life and aggregate list demand, approve a discount and see completed sales for the Kolkata calendar day |

## Acceptance rules

- New holds last 10–30 minutes according to estimated travel time. A buyer can hold up to three active product lines. Each vendor gets a separate expiry and code. The server reserves stock and snapshots unit price in one transaction. Cancellation, rejection and expiry restore the held units once. Completion requires an accepted hold, vendor ownership and the pickup code.
- The walking calculation uses the next 200 m on the saved segment and an 80 m lateral corridor. Up to 30 m lateral distance counts as zero detour. Other matches add twice that distance. Ranking uses zero detour, then price, then distance ahead. Walking estimates use 80 m/min.
- A vendor may publish a 30–50% discount up to their configured cap. The deal price applies on its publication date from 19:30 inclusive to 21:30 exclusive in Asia/Kolkata.
- Surplus suggestions start at 17:30. From 18:00, over half the original lot remaining triggers a warning. Remaining units multiplied by the fraction of shelf life consumed gives the risk score. Area demand totals require five distinct verified customers who opted in. The vendor approves publication.
- Price guidance requires a vendor-entered comparable price and source. The displayed rule explains freshness, remaining stock and seasonal adjustments. Vendor edits control the final price.
- Proximity requests specify a public meeting point, extra metres and minutes. Suggested rupees equal base + per-km rate × metres/1000 + per-minute rate × minutes, rounded. The vendor can accept, reject or counter. The customer can accept or reject a counteroffer.
- Environmental estimates use completed pickups × 35 g of plastic and completed pickups × 0.60 × 4 km × 0.045 kg/km of CO₂.
- Optional feedback requires a completed buyer-owned pickup. Both parties can report disputes tied to their own reservation, including an incomplete handoff. Administrators inspect evidence, review vendor responses and record decisions. Suspension and reactivation are separate administrative actions. Vendors can appeal rejection or suspension.

The API enforces identity, role and ownership on sensitive actions. The independent demo uses the same business rules with fictional actors selected in the browser. The original Android prototype remains an offline client with its own data.
