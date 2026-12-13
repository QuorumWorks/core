const meetingProviders: Array<[string[], string]> = [
  [['zoom.us', 'zoom.com', 'zoomgov.com'], 'Zoom'],
  [['meet.google.com'], 'Google Meet'],
  [['teams.microsoft.com', 'teams.live.com', 'msteams.link'], 'Microsoft Teams'],
  [['webex.com', 'webex.us'], 'Webex'],
  [['gotomeeting.com', 'gotomeet.me'], 'GoTo Meeting'],
  [['meet.jit.si', '8x8.vc'], 'Jitsi'],
  [['ringcentral.com'], 'RingCentral'],
  [['bluejeans.com'], 'BlueJeans'],
]

export function inferMeetingLocation(meetingLink: string | null | undefined): string | null {
  if (!meetingLink) return null
  try {
    const hostname = new URL(meetingLink).hostname.toLowerCase().replace(/^www\./, '')
    for (const [domains, provider] of meetingProviders) {
      if (domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) {
        return `Online meeting (${provider})`
      }
    }
    return hostname ? 'Online meeting' : null
  } catch {
    return null
  }
}
