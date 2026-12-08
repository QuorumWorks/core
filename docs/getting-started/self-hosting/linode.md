# Deploy QuorumWorks on Linode

QuorumWorks provides a StackScript that installs the current stable Docker Hub release on a new Ubuntu 24.04 Linode. It configures Docker Compose, persistent SQLite storage, Caddy HTTPS, SMTP, and upgrade/rollback commands.

> SQLite is the default database for this deployment. The database stays in a Docker volume across container upgrades. The StackScript does not install a separate database server.

## What you need

- An Akamai Cloud account and a new Linode running Ubuntu 24.04.
- A domain name with an A record pointing to the Linode's public IPv4 address. DNS must resolve before Caddy can obtain a certificate.
- An SMTP service and its host, port, username, and password. Port 587 is the default. Akamai may restrict outbound email ports on your account. **Request permission from Akamai Support to have the required outbound SMTP port(s) enabled before relying on email delivery.**
- A Docker Hub connection to `pilotkid/quorumworks-api` and `pilotkid/quorumworks-site` (the images are public).

::: warning Email port approval
Linode can restrict outbound SMTP ports. Contact Akamai Support and ask for permission to use the SMTP port required by your email provider. Until access is enabled, sign-in links and other email may not be delivered. See [Email Providers](/getting-started/configuration/email-providers) for provider settings.
:::

## Deploy with the StackScript

The source is [`ops/linode/stackscript.sh`](https://github.com/QuorumWorks/core/blob/master/ops/linode/stackscript.sh). In Cloud Manager, create an Account StackScript from that file, choose Ubuntu 24.04, and enter the domain, administrator email addresses, sender address, and SMTP credentials. Leave the release version as `latest` to use the latest stable GitHub release, or enter a version such as `0.1.1` to pin it.

Allow inbound TCP ports 22, 80, and 443 in the Linode firewall. Port 8080 is bound to localhost and should not be opened publicly. The installation log is `/var/log/quorumworks-install.log`; the application is installed in `/opt/quorumworks`.

After DNS is live and Caddy finishes certificate setup, visit `https://your-domain`. The first administrator signs in by email, so verify SMTP before relying on the instance.

## Upgrade and rollback

The API applies database migrations at startup. The upgrade command stops the API, makes a timestamped archive of the persistent database volume, updates the selected release, and restarts the app:

```bash
sudo quorumworks-upgrade            # latest stable release
sudo quorumworks-upgrade 0.1.1       # pin an exact release
```

Rollback the app image to a prior release:

```bash
sudo quorumworks-rollback 0.1.1
```

If the newer release changed the schema, restore the matching pre-upgrade backup as part of rollback:

```bash
sudo quorumworks-rollback 0.1.1 /opt/quorumworks/backups/quorumworks-YYYYMMDDTHHMMSSZ.tar.gz
```

Restoring a backup replaces the current database volume. Take a copy of the current backup first if you need to preserve it. Keep independent off-server backups for disaster recovery.

## Quick Deploy Apps and referral link

The checked-in StackScript is the first distribution step. You can create it as an Account StackScript and make it public as a Community StackScript. Akamai notes that public Community StackScripts cannot later be made private or deleted, so publish only after reviewing the release source.

Quick Deploy Apps are a separate catalog submission through Akamai's Developer Apps program. The StackScript, deployment guide, and release images are the required project artifacts; Akamai's listing review and publication must be completed in Cloud Manager/with Akamai. A public StackScript alone does not create a Quick Deploy Apps listing.

**Referral disclosure:** This project uses [my Linode referral link](https://www.linode.com/lp/refer/?r=818df6e4fd9d5a33aa2255470f8996850885f13e). If you create an account through it, I may receive referral credit. You may also qualify for a signup credit; eligibility and amounts depend on Linode's current [referral program terms](https://www.akamai.com/cloud/referral-program).

See Akamai's docs for [StackScripts](https://techdocs.akamai.com/cloud-computing/docs/stackscripts), [making a StackScript public](https://techdocs.akamai.com/cloud-computing/docs/manage-stackscripts), and [Quick Deploy Apps](https://techdocs.akamai.com/quick-deploy-apps/docs/overview).
