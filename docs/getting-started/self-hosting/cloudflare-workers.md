# Deploy the site and API with Cloudflare

The Vue site is a Cloudflare Pages project. The API is a Worker backed by D1. Route `/api/v1/*` on `quorumworks.online` to the API Worker and use the same domain for Pages so the frontend can call the API without cross-origin configuration.

## Create D1

From the repository root:

```sh
npm ci
npx wrangler d1 create quorumworks
```

Copy the generated database ID into `api/wrangler.jsonc` in the `d1_databases` entry. The checked-in placeholder is not deployable. Wrangler reads the SQL files from `migrations/`.

Apply migrations and deploy the API:

```sh
npx wrangler d1 migrations apply quorumworks --remote --config api/wrangler.jsonc
npm run deploy:worker --workspace @quorumworks/api
```

The deploy command stamps the Worker and outgoing emails with the root package version and the current server/frontend Git commit IDs. It requires a Git checkout, `GITHUB_SHA`, or explicit `SERVER_GIT_SHA` and `FRONTEND_GIT_SHA` environment values. Set the two explicit hashes when the API and Pages site are deployed from different commits.

To validate the Worker bundle without deploying, run `npm run build:worker --workspace @quorumworks/api`.

Add a Worker route in the Cloudflare dashboard for `quorumworks.online/api/v1/*` and associate it with the deployed Worker. Configure the API Worker environment values `ADMIN_EMAILS`, `REPRESENTATIVE_EMAILS`, `EMAIL_FROM`, and `PUBLIC_URL=https://quorumworks.online`.

## Cloudflare Email Service

The Worker uses the native `EMAIL` binding declared in `api/wrangler.jsonc`. Onboard the sending domain in Cloudflare Email Service and set `EMAIL_FROM` to an address on that domain. Do not set SMTP credentials for the binding provider.

Cloudflare Email Service’s Free plan only sends to verified recipient addresses. Sending to arbitrary homeowners requires the applicable paid Workers plan. For local development, a Worker binding may be simulated; use a remote binding only when you intend to send real email.

The email adapter also supports the Cloudflare REST API. If using it from a Worker, set `EMAIL_PROVIDER=cloudflare-api` and add `CLOUDFLARE_ACCOUNT_ID` plus `CLOUDFLARE_EMAIL_API_TOKEN` as Worker secrets. The native binding is the default and avoids storing an API token in the Worker.

## Deploy the site

```sh
npm run build --workspace @quorumworks/site
npx wrangler pages project create quorumworks
npx wrangler pages deploy site/dist --project-name quorumworks
```

The site build also builds the VitePress documentation into `site/dist/docs/`. The documentation homepage is served at `https://quorumworks.online/docs/`; deploy the site output directory as usual to publish both the election app and its docs.

The site build reads `CF_PAGES_COMMIT_SHA` on Cloudflare Pages or the current Git checkout. When building outside either environment, set both `SERVER_GIT_SHA` and `FRONTEND_GIT_SHA`; production builds stop if the hashes are missing or invalid.

Attach `quorumworks.online` to the Pages project. Ensure the Worker route for `/api/v1/*` remains assigned so API requests reach the Worker.

## Local development

```sh
npm run dev:site
npx wrangler dev --config api/wrangler.jsonc
```

Use Wrangler’s local D1 workflow for development and run `npx wrangler d1 migrations apply quorumworks --local --config api/wrangler.jsonc` after changing migrations. The local frontend proxy targets the Node API by default; set `VITE_API_BASE` when using a different local Worker URL.
