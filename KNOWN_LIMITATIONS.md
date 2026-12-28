# Known limitations

- The deployed runtime uses pooled Neon PostgreSQL. Failover and load capacity remain untested. Free quotas and idle compute can delay or interrupt requests.
- Email reset requires a verified address. Delivery depends on Brevo availability, quotas and mailbox filtering. Keep recovery codes offline. SMS OTP is unavailable. Vendor approval uses a human review of the submitted business profile. Identity-document verification was not tested.
- Copy the pickup code when it is issued. Only its digest is stored. Losing the code requires cancellation and a fresh reservation while stock is available.
- Expiry and cart cleanup occur on subsequent catalog reads and authenticated market requests. The next market operation releases expired stock before calculating availability. No wall-clock scheduler runs while the server is idle.
- Walking uses a user-defined straight segment. Street routing, turn directions and walking progress along a multi-segment path are outside the reviewed implementation. Browser positions can be stale indoors or while a tab is suspended. Stationary shops remain open until switched offline.
- The price reference and seasonal input are vendor-supplied. The app has no independent market feed. Standalone requests use customer estimates. Checkout visits use coarse straight-line travel estimates. Direct-payment amounts and impact figures are records and estimates, respectively.
- The English, Hindi, Kannada and Tamil catalogs cover navigation and key workflows. Some administrative explanations, validation messages, statuses and recommendation text remain English. Native-speaker review is outstanding.
- Voice input uses on-device browser support for the inventory draft. Hardware microphone recognition across all four languages remains unverified. Manual entry works independently.
- Web push transport has a tested adapter and a session-scoped subscription. Actual OS delivery needs an operator contact, permission, a compatible push service and an end-user device. The in-app inbox was exercised locally. Delivery after every user leaves is opportunistic.
- Images and evidence are stored in the database with small byte and pixel limits. Private-evidence retention periods, account deletion and an operational backup schedule need an operator decision before a public pilot.
- Customer and vendor workspaces were exercised with Chrome and emulated viewport/geolocation. Physical Android/iOS devices, Safari, long-running outdoor sessions and screen-reader review remain unverified.
- The APK was inspected as a ZIP archive and the team guide was read. The APK was not launched on an emulator or phone. Web visual design is provisional. No Android backend connection was made.
- GitHub Pages serves the independent fictional demo. Vercel Hobby hosts the personal portfolio application. Commercial operation requires a separate hosting review.

- Carts and issued codes are memory-only. Refreshing clears them. Active live holds remain on the server until cancelled, completed or expired. Check Pickups before retrying a checkout after connectivity loss.
- Visits require one nearby vendor per checkout. Needs alerts depend on fresh vendor updates. Stale locations, device permissions and polling can delay or prevent a match. Closed-browser delivery is unverified.
- Plans need sales recorded with an area after migration 005. A new SKU, changed area, stockout, shop closure or sparse sales can reduce coverage or accuracy. Sample forecasts demonstrate the method only.

- On-device dictation depends on browser support, downloaded language packs and microphone consent. The draft parser expects product, integer quantity, unit and integer rupee price in that order. Use digits for larger numbers. Manual entry remains available. Actual microphone recognition was not verified.
- A lot photo is a vendor statement for the listing, not a guarantee about delivered goods. The comparison uses normalized exact produce names, known unit conversions and whole packs. It cannot infer synonyms, grade or quality.
- Suggested stops are independent area signals. Stock may cover one stop without covering the whole suggested list. Weekly matching requires a market event such as fresh vendor location or inventory updates. No closed-app alert guarantee.
