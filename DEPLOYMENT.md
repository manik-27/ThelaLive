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

[Production](https://thelalive.vercel.app/) runs on Vercel Hobby in Singapore with a pooled Neon Free PostgreSQL connection. The CLI deployment uses the Next.js build command directly. GitHub Pages serves the separately published demo. Source pushes and production releases are separate.

## Hosted PostgreSQL rollout

The live deployment uses a personal, noncommercial Vercel Hobby project and Neon Free PostgreSQL. Check the actual account plans before provisioning. Stop at any requirement for billing, a payment card or a paid upgrade. Provider references: [Hobby](https://vercel.com/docs/plans/hobby) and [Neon Free](https://neon.com/pricing).

Configure THELA_DATABASE_URL as a server-only production environment variable with the pooled Neon connection string. Keep THELA_DATA_DIR unset. The PostgreSQL client verifies TLS certificates for remote hosts. Initial startup obtains a transactional advisory lock and runs outstanding SQL migrations. Missing hosted configuration fails closed on Vercel. Keep test and production environments separate. The GitHub Pages demo has its own database in browser memory.

Run `npm run test:postgres` to exercise independent PostgreSQL connections and `npx tsx tests/postgres-browser.ts` after the Next build to test all three roles against a disposable PostgreSQL cluster. Each uses its own local database. Production verification used temporary accounts and a separate connection for readback. See TEST_REPORT.md.

## Transactional email release

Use [Brevo Free](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans) only. The account allowance is 300 emails per day, shared with other uses. The app limits attempts to 240 per 24-hour window. No card or paid upgrade. Confirm transactional sending is enabled before release.

1. [Verify the sender](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) with display name ThelaLive and a mailbox you control. Use the code inside Brevo.
2. [Generate a dedicated API key](https://help.brevo.com/hc/en-us/articles/209467485-Create-and-manage-your-API-keys) and paste directly into the Vercel project as BREVO_API_KEY. Set THELA_MAIL_FROM to the verified address alone. Mark both Sensitive, Production only. Keep credentials and email links out of source, logs and chat.
3. Deploy a new production build. The first API connection applies migration 004 transactionally under the existing migration lock. Existing accounts start unverified. The canonical link origin is https://thelalive.vercel.app/. The standalone demo uses local data only.
4. Use only approved inboxes and isolated accounts for live testing. For each role, verify via Profile with the current password, request a reset via Recover account, confirm sign-in with the replacement password and check old links and sessions fail. Replace recovery codes after resetting and store privately. Avoid changing the operator account during testing.
5. If delivery fails, check Brevo transactional activity and sender approval. Restore the previous deployment if necessary. Keep the additive schema and recovery-code fallback. Never report a generic reset response as proof of delivery.

### Authorized operator recovery

The Admin sign-in panel intentionally offers neither registration nor recovery. If locked out, open the shared **Recover account** form from the default Customer sign-in screen. Enter the administrator account’s verified address for a reset link, or use the account’s saved single-use recovery code. The role selector does not grant privileges or change the account role. After resetting, select Admin to sign in and replace the recovery codes in Profile. Keep links and codes private.
