# Local development

## Requirements

- Node.js 22 or newer
- npm
- Docker Compose for Mailpit or optional MySQL/PostgreSQL services

## Install and run

From the repository root:

```sh
npm ci
npm run dev
```

The Vue site runs at `http://localhost:5173` and the Node API at `http://localhost:8789`. The API defaults to an SQLite file under `api/data/`. To migrate that database without starting the API:

```sh
npm run db:migrate --workspace @quorumworks/api
```

The migration directory contains one base migration for a fresh database. The VS Code API launch configuration uses `data/quorumworks.sqlite`, while the normal API default uses `api/data/quorumworks.sqlite`; both local files are reset when starting from the new base schema. Stop the API before removing either file. In Docker, reset only the Compose API volume named `quorumworks-data`; do not use `docker compose down -v` if you want to keep optional MySQL or PostgreSQL volumes.

Useful checks from the repository root:

```sh
npm run check
npm test
npm run build
npm run docs:build
```

The site build also builds the VitePress docs into the site output under `/docs/`.

## Build provenance

The app version and 12-character backend/frontend Git revisions appear in the site footer, emails, and printable reports. Build scripts use `GITHUB_SHA`, Cloudflare Pages' `CF_PAGES_COMMIT_SHA`, or the current Git checkout. Set `SERVER_GIT_SHA` and/or `FRONTEND_GIT_SHA` when the API and site come from different revisions. Release builds require valid revision identifiers; `deploy:worker` rejects missing hashes.

For local builds without Git metadata, supply valid hashes only when you want to inspect build output. Use the actual source revisions for a release. See [Build and election transparency](/getting-started/features#build-and-election-transparency).

