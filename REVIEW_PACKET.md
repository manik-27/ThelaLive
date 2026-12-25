# ThelaLive 2.0 review

[Open the public demo](https://manik-27.github.io/ThelaLive/) or [view the screenshot walkthrough](https://manik-27.github.io/ThelaLive/walkthrough.html). The demo uses fictional accounts, simulated cart movement and an in-memory database. Refresh resets it.

1. As customer, reserve a unit at Rose Street Greens and copy the pickup code. Inspect the shopping list and alternatives under Walking.
2. Switch Demo role to vendor. Accept the newest reservation in Pickups. Enter the code, complete the sale and check Inventory for the daily total.
3. Switch to admin. Review the sample complaint in Cases and enter a decision. Check the Desk log and reset the demo.

For live local review, follow [setup and admin provisioning](README.md). Use separate browser profiles for each role. Approve a vendor, share a position, add stock and reserve it as a customer. Validate a counteroffer, direct pickup and complaint. The Chrome test in `tests/browser/live.spec.ts` automates this journey with synthetic accounts and location.

## Review evidence

- [Customer mobile](docs/screenshots/customer-mobile.png), [vendor mobile](docs/screenshots/vendor-mobile.png), [admin desktop](docs/screenshots/admin-desktop.png)
- [Feature status](DEVELOPMENT_STATUS.md), [business rules](PRODUCT_SPECIFICATION.md), [test report](TEST_REPORT.md)
- [Security and storage decisions](TECHNICAL_DECISIONS.md), [deployment](DEPLOYMENT.md), [remaining limitations](KNOWN_LIMITATIONS.md)

[Open the live site](https://thelalive.vercel.app/). Sign in at the same URL for every role. Public registration supports customers and vendors. The operator provisions administrative access separately after checking the account identity.

The public source snapshot uses a GitHub privacy address. Original local history is retained separately. The static release contains the previously tested demo assets. Real accounts, verification records, evidence and sales use the Vercel Next.js API and Neon Free PostgreSQL.
