# Deployment

## Local live application

Use Node 26, npm 11 and a single Node process with a writable persistent data directory. From the project root run `npm ci`, `npm run build` and `npm start -- --hostname 127.0.0.1`. The operator owns the machine and data. No account creation or billing setup is required.

The first API request applies numbered migrations. The default directory is `.thelalive/`. Set `THELA_DATA_DIR` explicitly in the shell for both server and administrative commands if relocating it. Stop the server before copying this directory for a backup, restoring a copy or running the administrator CLI. Keep backups private. The directory contains passwords in hashed form, session data, evidence, personal addresses and optional push keys. Restrict filesystem access to the operator. Test restoration on a separate copy.

For optional web push, set `THELA_PUSH_CONTACT` to an operator-controlled mailto URI or HTTPS contact URL. Users grant permission in Notifications. The server generates VAPID keys locally. Pending alerts are processed on authenticated requests. In-app messages remain available when delivery fails.

## Static demo

GitHub Pages serves the root of the `gh-pages` branch. Publish only the contents of `public/demo` to that branch and keep `.nojekyll` at the root. The source branch is `main`.

```sh
npm ci
npm run demo:build
python3 -m http.server 8080 --bind 127.0.0.1 --directory public/demo
```

The output directory is a complete static site. It includes the walkthrough and screenshots. Browsers fetch sizable WASM and database assets on first load. Serve `.wasm` as `application/wasm`, enable normal browser caching and HTTPS for remote use.

For an authorized Cloudflare Pages deployment, use build command `npm ci && npm run demo:build` and output directory `public/demo`. A Pages configuration is supplied in `demo/wrangler.jsonc`. A project-scoped Pages write permission or an account member able to create that project is needed. Use the provided free subdomain. The same files work on an ordinary static server. Do not upload the repository root or data directory. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Live hosting decision

The reviewed live target is the local persistent Node runtime. A public live deployment needs a persistent machine and HTTPS. Set `THELA_ORIGIN` to the exact external HTTPS origin behind a trusted reverse proxy and keep the backend port private. Confirm backup/retention arrangements before accepting personal data. Cloudflare static hosting cannot run the disk-backed API. Moving to a Workers API plus a hosted database requires replacing the server storage and password runtime and verifying transaction isolation there. Free-tier limits can interrupt service. The independent demo can stay on a separate host.

## Hosted PostgreSQL rollout

The hosted candidate uses a personal, noncommercial Vercel Hobby project and Neon Free PostgreSQL. Check the actual account plans before provisioning. Stop at any requirement for billing, a payment card or a paid upgrade. Provider references: [Hobby](https://vercel.com/docs/plans/hobby) and [Neon Free](https://neon.com/pricing).

Configure THELA_DATABASE_URL as a server-only production environment variable with the pooled Neon connection string. Keep THELA_DATA_DIR unset. The PostgreSQL client verifies TLS certificates for remote hosts. Initial startup obtains a transactional advisory lock and runs outstanding SQL migrations. Missing hosted configuration fails closed on Vercel. Keep test and production environments separate. The GitHub Pages demo has its own database in browser memory.

Run `npm run test:postgres` to exercise independent PostgreSQL connections and `npx tsx tests/postgres-browser.ts` after the Next build to test all three roles against a disposable PostgreSQL cluster. Each uses its own local database. Production verification still requires an authenticated deployment, a test-only review account for each role and a persistence check across sessions.
