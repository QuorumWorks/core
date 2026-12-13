<div align="center">
  <img src="assets/quorumworks-wordmark.svg" alt="QuorumWorks" width="360" height="76">

  <p><strong>Clear, accountable elections for homeowner associations.</strong></p>

  <p>
    <a href="https://quorumworks.github.io/core/"><strong>Read the documentation</strong></a>
    ·
    <a href="https://quorumworks.github.io/core/getting-started/self-hosting/docker">Deploy with Docker</a>
    ·
    <a href="https://quorumworks.github.io/core/getting-started/self-hosting/linode">Deploy on Linode</a>
    ·
    <a href="https://ko-fi.com/marcellobachechi">Support on Ko-fi</a>
    ·
    <a href="https://github.com/QuorumWorks/core/blob/master/LICENSE">MIT License</a>
  </p>

  <p>
    <a href="https://github.com/QuorumWorks/core/actions/workflows/validate.yml"><img alt="Validation workflow" src="https://github.com/QuorumWorks/core/actions/workflows/validate.yml/badge.svg?branch=master"></a>
    <a href="https://github.com/QuorumWorks/core/actions/workflows/publish-docs.yml"><img alt="Documentation publishing workflow" src="https://github.com/QuorumWorks/core/actions/workflows/publish-docs.yml/badge.svg?branch=master"></a>
    <a href="https://img.shields.io/docker/v/pilotkid/quorumworks-api?label=API%20image"><img alt="QuorumWorks API Docker image" src="https://img.shields.io/docker/v/pilotkid/quorumworks-api?label=API%20image"></a>
    <a href="https://img.shields.io/docker/v/pilotkid/quorumworks-site?label=Web%20image"><img alt="QuorumWorks web Docker image" src="https://img.shields.io/docker/v/pilotkid/quorumworks-site?label=Web%20image"></a>
  </p>
  <p><a href="https://deploy.workers.cloudflare.com/?url=https://github.com/QuorumWorks/core">Deploy to Cloudflare Workers</a></p>
</div>

> **Referral disclosure:** This project links to a Linode referral link. If you sign up through [my referral link](https://www.linode.com/lp/refer/?r=818df6e4fd9d5a33aa2255470f8996850885f13e), I may receive referral credit. Your signup may also qualify for a credit under Linode's current terms.

QuorumWorks helps HOA teams prepare elections, manage homeowner participation, and share results with a clear record of the process. It supports multiple ballots, property eligibility, proxy voting, check-in, and anonymous results for election representatives.

## Get started

Choose the setup that fits your environment:

- [Self-host with Docker Compose](https://quorumworks.github.io/core/getting-started/self-hosting/docker) — run the API and web app together using published Docker Hub images.
- [Deploy on Linode](https://quorumworks.github.io/core/getting-started/self-hosting/linode) — install a stable release with HTTPS, persistent storage, and upgrade/rollback commands.
- [Deploy to Cloudflare](https://quorumworks.github.io/core/getting-started/self-hosting/cloudflare-workers) — deploy the combined app to one Worker or run the API on Workers and the Vue app on Pages.
- [Configure email](https://quorumworks.github.io/core/getting-started/configuration/email-providers) — choose SMTP or Cloudflare Email and configure delivery.
- [Start developing locally](https://quorumworks.github.io/core/development/local-development) — use Node.js 22 or newer and npm.

For local development:

```sh
npm ci
npm run db:migrate --workspace @quorumworks/api
npm run dev
```

The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:8789`. The local API uses SQLite at `api/data/quorumworks.sqlite` by default.

## Features

- Create elections with multiple ballots and configurable schedules.
- Import homeowner addresses and manage voter eligibility.
- Support proxy assignments, election check-in, and homeowner voting.
- Share anonymous results with election representatives.
- Keep an audit trail for proxy assignment changes.

See the [feature guide](https://quorumworks.github.io/core/getting-started/features) for details and limitations.

## Documentation

The [QuorumWorks documentation](https://quorumworks.github.io/core/) includes setup guides, election workflows, configuration references, and development notes. The source lives in [`docs/`](docs/).

## Support development

If QuorumWorks is useful to you, you can [support its development on Ko-fi](https://ko-fi.com/marcellobachechi).

## Container images

Stable `vX.Y.Z` releases publish these images to Docker Hub and update the `latest` tags:

- [`pilotkid/quorumworks-api`](https://hub.docker.com/r/pilotkid/quorumworks-api)
- [`pilotkid/quorumworks-site`](https://hub.docker.com/r/pilotkid/quorumworks-site)

The Docker Compose file in the repository is for local development and testing. For an example that uses the published images, start with [`docker-compose.example.yml`](docker-compose.example.yml) and the [Docker deployment guide](https://quorumworks.github.io/core/getting-started/self-hosting/docker).

## Project layout

| Path          | Purpose                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `api/`        | Hono API, Kysely database layer, Node and Cloudflare Worker entrypoints |
| `site/`       | Vue 3 application and election management interface                     |
| `migrations/` | SQL schema migrations                                                   |
| `docs/`       | VitePress user and developer guides                                     |

## Project status

QuorumWorks is actively developed. Before using it for a binding election, review the [deployment and operations guides](https://quorumworks.github.io/core/), validate the database and email configuration in your environment, and run a complete election workflow.

## To do

- Publish QuorumWorks as a Quick Deploy App in the Linode Marketplace. The StackScript and deployment guide are prepared; the marketplace listing and publication still need to be completed.

## Contributing

See the [contribution guide](https://quorumworks.github.io/core/development/contributing) and [development documentation](https://quorumworks.github.io/core/development/).

## License

QuorumWorks is released under the [MIT License](LICENSE). You can also [support development on Ko-fi](https://ko-fi.com/marcellobachechi).
