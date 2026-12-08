# Self-host QuorumWorks with Docker Compose

`docker-compose.yml` is for local development and testing: it builds from the checkout and includes optional Mailpit and database profiles. For a production-style example that pulls versioned Docker Hub images, see [`docker-compose.example.yml`](https://github.com/QuorumWorks/core/blob/master/docker-compose.example.yml). SQLite is the default database and persists in a named Docker volume.

::: tip Default database
Node and Docker deployments use SQLite by default. You do not need to install or configure a separate database service to get started. Cloudflare Worker deployments use D1 instead.
:::

## Requirements

- Docker Engine with the Compose plugin
- A domain and an SMTP provider, or a Cloudflare Email Service account for real email delivery

## Configure and start

```sh
cp .env.example .env
```

Edit `.env` before starting:

- Set `ADMIN_EMAILS` to a comma-separated list of election administrators.
- Set `REPRESENTATIVE_EMAILS` to representatives who can view closed results.
- Set `PUBLIC_URL` to the URL voters and admins will use.
- Set `EMAIL_FROM` and SMTP settings, or select Cloudflare Email Service as described below.
- Replace every example password if you enable a database profile.
- Set `SERVER_GIT_SHA` and `FRONTEND_GIT_SHA` to the commit IDs for the API and site builds. For a single-repository checkout, `git rev-parse --short=12 HEAD` can be used for both. Docker builds require these IDs because the build context does not include `.git`.

Start the site and API:

```sh
docker compose up --build -d
```

Open `http://localhost:8080` for the election app and `http://localhost:8080/docs/` for the documentation homepage. The API health endpoint is available at `http://localhost:8080/health`; API routes use `/api/v1/`.

## Release images

Pushing a matching stable `vX.Y.Z` tag builds and publishes two Docker Hub images: `${DOCKERHUB_NAMESPACE}/quorumworks-api:X.Y.Z` and `${DOCKERHUB_NAMESPACE}/quorumworks-site:X.Y.Z`. Stable releases also update the `latest` tags. The GitHub Actions workflow requires `DOCKERHUB_NAMESPACE` as a repository variable and `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` as repository secrets. The Docker Hub account must have permission to push to that namespace.

## Email providers

For local development, the optional Mailpit service captures email without delivering it externally. Start it with `docker compose --profile email up -d mailpit`, set `SMTP_HOST=mailpit` and `SMTP_PORT=1025` for the API container, then open `http://localhost:8025` to inspect messages. The API container reaches Mailpit by its Compose service name. Mailpit is not enabled in the default Compose profile.

### Generic SMTP

Set `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, and, when required, `SMTP_USER` and `SMTP_PASSWORD`. Port 465 uses implicit TLS; other ports use unencrypted/STARTTLS behavior only as provided by the Nodemailer transport configuration. Use a provider configuration that your host permits.

### Cloudflare Email Service

Cloudflare Email Service requires an onboarded sending domain. To use its REST API from Docker:

```dotenv
EMAIL_PROVIDER=cloudflare-api
EMAIL_FROM=QuorumWorks <elections@your-domain.example>
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_EMAIL_API_TOKEN=your-email-sending-token
```

The API token needs Email Sending permission. Keep `.env` private and do not commit it. Cloudflare also accepts authenticated SMTP on port 465; for that option, set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.mx.cloudflare.net`, `SMTP_PORT=465`, `SMTP_USER=api_token`, and `SMTP_PASSWORD` to the Cloudflare API token. The token is a secret.

## Use MySQL or PostgreSQL (optional)

The Compose file includes optional database services. Stop the stack before changing the database driver, then set the matching driver and connection URL in `.env`.

MySQL example:

```dotenv
DATABASE_DRIVER=mysql
DATABASE_URL=mysql://quorumworks:change-this-local-password@mysql:3306/quorumworks
MYSQL_PASSWORD=change-this-local-password
MYSQL_ROOT_PASSWORD=change-this-root-password
```

Start MySQL first and wait for its health check, then start the app:

```sh
docker compose --profile mysql up -d mysql
docker compose --profile mysql up --build -d api site
```

PostgreSQL example:

```dotenv
DATABASE_DRIVER=postgres
DATABASE_URL=postgres://quorumworks:change-this-local-password@postgres:5432/quorumworks
POSTGRES_PASSWORD=change-this-local-password
```

Start PostgreSQL first and wait for its health check, then start the app:

```sh
docker compose --profile postgres up -d postgres
docker compose --profile postgres up --build -d api site
```

The API applies unapplied SQL migrations when its container starts. Back up the database before changing database engines; changing the driver does not copy existing data.

## Operations

```sh
docker compose logs -f api
docker compose down
```

`docker compose down` preserves named database volumes. To create a SQLite backup, stop the API and copy the `quorumworks-data` volume using Docker’s volume tooling. Do not remove the volume unless you intend to delete the database.
