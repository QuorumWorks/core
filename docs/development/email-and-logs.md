# Email and API logs

For deployment provider setup, see [Email Providers](/getting-started/configuration/email-providers). This page covers local email testing and API request diagnosis.

## Test SMTP with Mailpit

Mailpit captures email locally without delivering it to real recipients. Start it with:

```sh
docker compose --profile email up -d mailpit
```

The VS Code API launch profile sends mail to `127.0.0.1:1025` and proxies frontend API requests to port `8789`. Start the QuorumWorks full-stack profile, request a sign-in link for `hoa-admin@example.org`, then view the captured email at `http://localhost:8025`.

If you run the API separately, configure `EMAIL_PROVIDER=smtp`, `EMAIL_FROM=QuorumWorks Local <elections@localhost.test>`, `SMTP_HOST=127.0.0.1`, and `SMTP_PORT=1025`. Leave SMTP credentials empty. Stop Mailpit with `docker compose --profile email stop mailpit`.

## Read API logs

The API writes structured, one-line JSON logs to stdout. Rejected requests (4xx), failed requests (5xx), and unhandled exceptions are logged. The response's `X-Request-ID` matches its log entry. Set `LOG_LEVEL=debug` locally to include successful requests and sanitized exception details. In Docker, follow the API logs with `docker compose logs -f api`.

Logs omit request bodies, query strings, email addresses, session cookies, magic-link tokens, credentials, and vote selections. SQL error messages are also omitted. Use the request ID and stable `errorCode` to investigate a failure.

The sign-in endpoint is `POST /api/v1/auth/request`. Entering that URL in a browser address bar sends `GET`, not the required `POST`. If the API is unreachable through Vite, the proxy logs `api_proxy_error` and returns a `502` with its own request ID.

