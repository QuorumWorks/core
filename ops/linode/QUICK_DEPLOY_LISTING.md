# Akamai Quick Deploy Apps submission draft

This is the project-side listing content for a future Akamai Developer Apps submission. Akamai controls submission fields, review, and publication; this file does not submit or publish the app.

## Listing details

- **App name:** QuorumWorks Community Elections
- **Category:** Business / Productivity
- **Short description:** Run secure, auditable community elections with property eligibility, proxies, check-in, online ballots, and shareable results.
- **Source:** https://github.com/QuorumWorks/core
- **Documentation:** https://quorumworks.github.io/core/getting-started/self-hosting/linode
- **License:** MIT
- **Deployment:** One Ubuntu 24.04 Linode with Docker Compose, SQLite, and Caddy HTTPS
- **Ports:** Public TCP 80 and 443; SSH 22 for operator access; application port 8080 remains localhost-only
- **Persistent data:** Docker volume `quorumworks_quorumworks-data`
- **Release policy:** latest stable release by default; deployment form allows pinning an exact release
- **Support contact:** Use the GitHub repository Issues page
- **Referral URL:** Add the account owner's personal Akamai Cloud referral link before sending the listing for review.

## Listing description

QuorumWorks helps homeowner associations run clear, accountable elections. Organize ballots and property eligibility, manage proxies and meeting check-in, let eligible members vote online, and share a clear record of the results. This deployment uses SQLite by default and stores its data in a persistent volume. Configure a domain and SMTP provider to send passwordless sign-in emails.

## Publisher checklist

1. Create the StackScript as an Account StackScript and deploy a private test Linode first.
2. Verify fresh install, DNS/TLS, SMTP sign-in, election setup, voting, backup, upgrade, and rollback.
3. Review the [Akamai referral terms](https://techdocs.akamai.com/cloud-computing/docs/referral-program) and replace the referral placeholder with the owner's personal link.
4. Make the StackScript public only after deciding it is ready; Akamai does not allow a public Community StackScript to be made private or deleted.
5. Submit QuorumWorks to the Akamai Developer Apps program and provide this documentation and listing text.
6. After approval, update the core README and docs with the official Quick Deploy Apps listing URL.
