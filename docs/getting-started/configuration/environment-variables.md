# Environment Variables

Copy `.env.example` to `.env` for Docker or Node, then set values for your deployment. Keep `.env` out of version control and store production credentials as platform secrets. Cloudflare Workers use the `DB` and `EMAIL` bindings in addition to configured variables and secrets.

| Variable                             | Purpose                                                                                                                                               |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADMIN_EMAILS`                       | Comma-separated addresses allowed to administer elections.                                                                                            |
| `REPRESENTATIVE_EMAILS`              | Comma-separated addresses allowed to view closed results.                                                                                             |
| `PUBLIC_URL`                         | Public site base URL used to create sign-in links.                                                                                                    |
| `DATABASE_DRIVER`                    | `sqlite`, `mysql`, or `postgres` for Node/container deployments. Workers use D1.                                                                      |
| `DATABASE_URL`                       | SQLite file path or MySQL/PostgreSQL connection URL.                                                                                                  |
| `EMAIL_PROVIDER`                     | `smtp`, `cloudflare-api`, or `cloudflare-binding`. Defaults vary by runtime: SMTP for Docker and binding for Workers.                                 |
| `EMAIL_FROM`                         | Sender name/address accepted by the configured provider.                                                                                              |
| `SMTP_HOST`, `SMTP_PORT`             | SMTP server and port when using SMTP.                                                                                                                 |
| `SMTP_USER`, `SMTP_PASSWORD`         | Optional SMTP credentials; keep the password secret.                                                                                                  |
| `CLOUDFLARE_ACCOUNT_ID`              | Cloudflare account ID for the REST API email provider.                                                                                                |
| `CLOUDFLARE_EMAIL_API_TOKEN`         | Secret token for the REST API email provider.                                                                                                         |
| `SERVER_GIT_SHA`, `FRONTEND_GIT_SHA` | Backend and frontend Git revisions when they are built from separate revisions or without Git metadata. Production builds require valid revision IDs. |
| `LOG_LEVEL`                          | API logging level; use `debug` for local troubleshooting. Logs omit credentials, email addresses, tokens, and vote selections.                        |
| `SITE_PORT`                          | Published site port in Docker Compose.                                                                                                                |

See [Email Providers](/getting-started/configuration/email-providers) for provider setup, the [Docker guide](/getting-started/self-hosting/docker) for a working container configuration, and [Cloudflare Workers](/getting-started/self-hosting/cloudflare-workers) for bindings and deployment.
