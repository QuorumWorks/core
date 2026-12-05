# Offline / Mail In Votes

This example is for an election distributed to homeowners and kept open for an extended, asynchronous voting window. There is no shared meeting time. Homeowners use their election link or code to cast their own votes online in QuorumWorks whenever convenient, before the published close deadline.

## Set the voting window

1. Finish the eligible address list and prepare each ballot while it is still a draft.
2. Set a closing date, time, and timezone for each ballot. Share that deadline with homeowners.
3. Open the election to make it available to homeowners and share its link or code. Keep the ballot unopened until the voting window begins; it remains editable until then.
4. Homeowners use the election link or code to access the open ballot and submit their own votes online. QuorumWorks records each vote as it is submitted and accepts votes until that ballot closes.
5. The ballot closes at its scheduled deadline and stops accepting votes. After all ballots are closed, an admin closes the election from **Settings**. The election-level close is a separate admin action and does not have its own schedule.

## Turn off proxy permissions

In **Settings**, disable **Voting proxies** and **Quorum-only proxies** for this election.

Voting proxies let someone submit a vote for another address. Over a long voting window, the homeowner and their proxy could both submit at different times. QuorumWorks gives an owner's later vote precedence over a proxy vote once, but keeping proxies off avoids delegated submissions and keeps each homeowner's vote direct.

Quorum-only proxies count an address toward quorum without a vote being submitted for it. In an asynchronous election, that would increase quorum without that address casting a ballot. Disable this setting so quorum progress reflects actual voter participation.

## Turn off check-in

Disable **Check-in** in **Settings**. Check-in records meeting attendance; there is no meeting attendance to record in an asynchronous vote. Check-ins also count toward quorum, so leaving them enabled could make quorum progress include people who have not submitted a ballot.

Turning check-in off prevents new attendance records but does not remove existing ones. Review any existing check-ins before the voting window so they do not unexpectedly contribute to the quorum total.

