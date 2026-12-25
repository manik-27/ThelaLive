# Known limitations

- The deployed runtime uses pooled Neon PostgreSQL. Failover and load capacity remain untested. Free quotas and idle compute can delay or interrupt requests.
- Account identifiers use email and password. Administrator recovery requires a previously saved code and the current sign-in email. Mailbox verification, emailed reset links and SMS OTP remain unavailable. Losing both password and codes requires a trusted operator. Vendor approval uses a human review of the submitted business profile. Identity-document verification was not tested.
- Copy the pickup code when it is issued. Only its digest is stored. Losing the code requires cancellation and a fresh reservation while stock is available.
- Expiry and cart cleanup occur on subsequent authenticated market requests. The next market operation releases expired stock before calculating availability. No wall-clock scheduler runs while the server is idle.
- Walking uses a user-defined straight segment. Street routing, turn directions and walking progress along a multi-segment path are outside the reviewed implementation. Browser positions can be stale indoors or while a tab is suspended. Stationary shops remain open until switched offline.
- The price reference and seasonal input are vendor-supplied. The app has no independent market feed. Incentive distances and times are customer estimates. Direct-payment amounts and impact figures are records and estimates, respectively.
- The English, Hindi, Kannada and Tamil catalogs cover navigation and key workflows. Some administrative explanations, validation messages, statuses and recommendation text remain English. Native-speaker review is outstanding.
- Voice input uses on-device browser support for the product name. Hardware microphone recognition across all four languages remains unverified. Manual entry works independently.
- Web push transport has a tested adapter and a session-scoped subscription. Actual OS delivery needs an operator contact, permission, a compatible push service and an end-user device. The in-app inbox was exercised locally. Delivery after every user leaves is opportunistic.
- Images and evidence are stored in the database with small byte and pixel limits. Private-evidence retention periods, account deletion and an operational backup schedule need an operator decision before a public pilot.
- Customer and vendor workspaces were exercised with Chrome and emulated viewport/geolocation. Physical Android/iOS devices, Safari, long-running outdoor sessions and screen-reader review remain unverified.
- The APK was inspected as a ZIP archive and the team guide was read. The APK was not launched on an emulator or phone. Web visual design is provisional. No Android backend connection was made.
- GitHub Pages serves the independent fictional demo. Vercel Hobby hosts the personal portfolio application. Commercial operation requires a separate hosting review.
