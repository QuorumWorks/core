# Email Providers

QuorumWorks sends admin and representative sign-in links and codes, plus homeowner vote receipts. Select an email provider in the API environment with `EMAIL_PROVIDER`; set `EMAIL_FROM` to an address your provider is allowed to send from.

## Configure email

1. Choose a provider that can send email from your deployment environment. Docker and Node deployments support SMTP and Cloudflare Email's REST API. Cloudflare Workers use the Cloudflare Email Service binding by default and can also use the REST API.
2. Set `EMAIL_FROM` to a verified sender address accepted by that provider.
3. Set `EMAIL_PROVIDER` and the provider-specific settings below. Keep passwords and API tokens in untracked environment files or platform secrets.
4. Start the API and send a sign-in link to an address you can access. Confirm delivery and check spam or provider logs if it does not arrive.

See [Environment Variables](/getting-started/configuration/environment-variables) for the full variable list. Linode deployments may require asking Akamai Support to enable outbound SMTP ports; see the [Linode deployment guide](/getting-started/self-hosting/linode#what-you-need).

## SMTP

Docker and Node deployments use SMTP by default. Set `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, and `SMTP_PORT`. Add `SMTP_USER` and `SMTP_PASSWORD` when your provider requires authentication. Port 465 uses implicit TLS; other ports use the Nodemailer transport's unencrypted/STARTTLS behavior.

For local testing, [Mailpit in the Docker guide](/getting-started/self-hosting/docker#email-providers) captures mail without delivering it to real recipients.

## Cloudflare Email Service binding

Cloudflare Workers use the native Email Service binding by default. Onboard a sending domain with Cloudflare, configure `EMAIL_FROM`, and leave SMTP credentials unset. The Cloudflare Email Service free plan only sends to verified recipients; sending to arbitrary homeowners requires an eligible paid plan.

## Cloudflare Email REST API

The API can use Cloudflare Email's REST API from a container or Worker. Set `EMAIL_PROVIDER=cloudflare-api`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_EMAIL_API_TOKEN`. Provide the account ID as a normal environment value and the token as a secret. The token needs Email Sending permission.

Keep credentials in untracked environment files or platform secrets. Never commit real credentials.

