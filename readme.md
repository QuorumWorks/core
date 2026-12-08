# QuorumWorks

QuorumWorks is an open-source HOA election tool. It supports multiple ballots per election, property eligibility, proxies, and anonymous results for election representatives.

## Start locally

Requirements: Node.js 22 or newer and npm.

```sh
npm ci
npm run db:migrate --workspace @quorumworks/api
npm run dev
```

The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:8789`. The local API defaults to SQLite at `api/data/quorumworks.sqlite`.

For admin access, set `ADMIN_EMAILS` and configure an email provider in the environment running the API. See [self-hosting with Docker](docs/getting-started/self-hosting/docker.md).

## Documentation site

The GitHub Pages workflow targets [quorumworks.github.io/core](https://quorumworks.github.io/core/); the repository's Pages source must be set to GitHub Actions before the first publish. Start the docs locally with `npm run docs:dev` and open `http://localhost:5174/docs/`. A product build includes the docs under `/docs/`; the source Markdown stays in `docs/`.

Stable `vX.Y.Z` tags publish `quorumworks-api` and `quorumworks-site` images to Docker Hub with version tags and update `latest`. The release workflows stamp the root, API, and site `package.json` files with the tag version and tagged commit SHA before publishing. Configure the `DOCKERHUB_NAMESPACE` repository variable and `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` repository secrets.

Admin and representative sign-in emails include a magic link and a one-time code. Successful sign-in opens the admin dashboard at `/admin`.

## Deploy

- [Cloudflare Pages and Workers](docs/getting-started/self-hosting/cloudflare-workers.md)
- [Docker Compose](docs/getting-started/self-hosting/docker.md)
- [Create an election](docs/elections/creating-an-election.md)
- [Import homeowner addresses](docs/elections/importing-addresses.md)
- [Documentation site](docs/index.md)
- [Development guides](docs/development/index.md)

The API is versioned under `/api/v1/`. For production, route `quorumworks.online/api/v1/*` to the Worker and serve the Vue site from Cloudflare Pages, or run both in Docker Compose.

## Current status

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for slice status and verification evidence. This is an early implementation; complete the database and deployment matrix before using it for a binding HOA election.

## License

MIT. See [LICENSE](LICENSE).
