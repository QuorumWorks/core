# Features

QuorumWorks is an online election app for homeowners associations. Election managers prepare the ballots and voter list; homeowners vote through the app; authorized representatives review results after voting closes. This page describes features currently implemented in the application.

::: tip Prepare the ballot before voting opens
Activate an election so homeowners can access its page while a ballot is still a draft. Managers can add and revise choices, including candidate names, until they open that ballot for voting.
:::

::: tip Self-host the election app
Run QuorumWorks on your own infrastructure with Docker Compose, or deploy the site and API on Cloudflare. See [self-hosting options](/getting-started/self-hosting/docker).
:::

::: tip Identify the software build used for each vote
The app shows version and source revision details throughout the site, and saves build identifiers with each vote. See [Build and election transparency](#build-and-election-transparency) for what those identifiers do and do not prove.
:::

## Election and ballot setup

- Create and manage multiple elections from the admin dashboard. Elections move through draft, open, and closed states.
- Keep an election available to homeowners while its individual ballots remain drafts. Each ballot opens and closes separately.
- Create ballots with multiple questions and editable answer choices. Set the maximum number of choices a voter may select for each question; add, remove, and reorder choices before opening.
- Questions use single-choice or multiple-choice options. The app does not currently offer ranked-choice or free-response questions.
- Opening a ballot freezes its questions and choices, so all voters receive the same ballot.
- Set an optional closing date, time, and timezone for each ballot, or close it manually. During voting, admins can monitor participation and start, reset, or cancel a five-minute close countdown.
- Close the election after every ballot is closed. Election closure makes its settings and records read-only.
- Set meeting date and time, location, and an optional online meeting link. Homeowners see these details on the election page.

Candidate names are entered by the election manager as ballot choices. QuorumWorks does not include a separate candidate application or nomination-submission workflow.

## Homeowner records and voter access

- Add addresses manually or import CSV and Excel files. Map property and mailing addresses, homeowner names, email addresses, phone numbers, and good-standing data.
- Review an import preview before applying changes. Existing addresses are matched despite differences in capitalization or repeated whitespace; duplicate rows in a file are skipped. Mapped fields update existing records while unmapped fields are left as they are. The original source row is retained with the property record.
- Import CSV or Excel files up to 10 MB and 5,000 rows. Source rows support up to 200 columns and 50 KB of stored data per address.
- Use recognized good-standing values or define an inclusive numeric range. Blank, nonnumeric, and out-of-range values in a numeric range are blocked from voting.
- The HOA maintains the address and eligibility roster. QuorumWorks does not independently check property ownership against external records.
- Add, edit, or remove property records and contacts. Before any ballot is published, admins can remove all addresses and their proxy assignments to restart setup.
- Share a public election link or election code. Each property also has a homeowner-specific code that opens the election with that address selected.
- Homeowners who select an address directly can verify it by entering an email address or phone number already saved for that property. The app checks for a match; it does not send a verification message. That verification lasts 12 hours in the same browser. A homeowner-specific code authorizes its matching address directly.
- Store multiple contact email addresses and phone numbers for a property.

See [Importing addresses](/elections/importing-addresses) and [Sharing election codes](/elections/sharing-election-codes).

## Online voting

- Homeowners cast their own votes online through QuorumWorks during the ballot's open window; they do not need to vote at a shared meeting time. The app records each submission and rejects further submissions for that address after its vote is counted, subject to owner-over-proxy precedence.
- With voting proxies enabled, a voter can select more than one eligible address entrusted to them and submit the same choices for those addresses. The page shows which addresses have already voted and which delegated votes remain.
- An owner can replace a proxy vote once. After the owner's vote is recorded, that address is locked against further submissions for the ballot.
- Voters see a scheduled close countdown when one is set. The ballot status refreshes while open, and the recorded vote status is still visible when they return. After two minutes without activity, the page returns to the election.
- QuorumWorks emails a receipt to the submitting property's saved email contacts. It identifies the ballot and recorded choices, including which addresses were included through a proxy. A delivery failure does not undo the recorded vote.

## Proxies, attendance, and quorum

- Enable or disable voting proxies and quorum-only proxies independently. Disabling a type suspends its assignments without deleting them.
- A voting proxy lets a homeowner assign their address to another property or to the HOA president. A quorum-only proxy represents an address toward quorum without granting voting rights.
- Admins can review, change, or remove proxy assignments; see an activity history of assignments, changes, revocations, and actors; and print or export the assignment list. Homeowners can submit a voting-proxy assignment for their own address when enabled.
- Admins can check in homeowners directly. Invited helpers use a separate link or enter their helper code on the home page, provide their name, and confirm the property before checking it in. Helper codes can be replaced, and each eligible address can be physically checked in only once. Admins can see check-in and proxy representation in a combined attendance list.
- Set a quorum percentage and review progress. Each eligible address counts once across recorded votes, physical check-ins, and enabled quorum-only proxy representation.
- Check-in can be disabled when no meeting attendance is being recorded. Disabling it revokes the active helper code; existing attendance records remain stored and continue to count toward quorum.

## Passwordless access and email

- Admins and representatives sign in using a one-time email link or code. Only configured admin and representative email addresses can access those roles.
- Admins create elections and manage their settings. Representatives can view closed results without admin controls.
- Sign-in links and codes expire after 15 minutes; codes allow up to five attempts.
- Email also delivers homeowner vote receipts. Configure SMTP or Cloudflare Email for your deployment.

## Results and reports

- After a ballot closes, authorized representatives can view vote totals and anonymous raw choices. Their result response omits property and address identifiers.
- Admins can generate a ballot-specific election-official code for the neutral counter or appointed volunteer committee. That code shows closed-ballot raw choices without voter identities or computed totals.
- Admin reports include participation summaries, vote totals, charts, winner or tie labels, and print/save-to-PDF support.
- Admins can print homeowner cards with a homeowner-specific code, a QR code that selects the address, the site URL, and editable voting instructions. Choose Letter, 4 × 6 inch, or 3 × 5 inch output.

The system retains internal vote-to-address associations to enforce eligibility and proxy precedence. Representative results omit those identifiers, but QuorumWorks does not provide cryptographic end-to-end ballot secrecy.

## Build and election transparency

- The app footer displays the app, backend, and frontend versions plus the backend and frontend Git revision identifiers. Links open the matching source commits when the identifiers are available.
- Outgoing emails and printable proxy and ballot reports include the build versions and source revisions as well.
- Each vote stores the app and package versions and the server and frontend Git revisions that were serving when the vote was recorded.
- Closed-ballot reports group votes by those build identifiers, showing which recorded builds were used and how many votes each build recorded.
- Production builds require revision identifiers so a release cannot silently ship with unknown source revisions.

These identifiers provide source-version provenance; they are not a cryptographic signature or independent attestation that a running server was uncompromised.

## Self-hosting and database options

- Run the site and API with Docker Compose, or deploy the site to Cloudflare Pages and the API to Cloudflare Workers with D1.
- Node and container deployments support SQLite, MySQL, and PostgreSQL. See [Supported databases](/getting-started/configuration/supported-databases).
- Configure SMTP or Cloudflare Email. See [Email providers](/getting-started/configuration/email-providers).

For step-by-step tasks, start with [Creating an election](/elections/creating-an-election), [Setting up proxies](/elections/setting-up-proxies), or the [meeting examples](/examples/in-person-meetings).

