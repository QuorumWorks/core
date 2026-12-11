export type EmailMessage = { to: string; subject: string; html: string; text: string }
export type BrandedEmailAccent = 'green' | 'orange'
export type BrandedEmailColors = {
  header: string
  headerText: string
  tint: string
  accent: string
  button: string
}

export function brandedEmailColors(accent: BrandedEmailAccent = 'green'): BrandedEmailColors {
  return accent === 'orange'
    ? {
        header: '#1c4c43',
        headerText: '#dce9df',
        tint: '#fbefe8',
        accent: '#a94f20',
        button: '#a94f20',
      }
    : {
        header: '#1c4c43',
        headerText: '#dce9df',
        tint: '#edf3ef',
        accent: '#1c4c43',
        button: '#1c4c43',
      }
}

export function renderBrandedEmail(options: {
  preheader: string
  category: string
  badge: string
  title: string
  contentHtml: string
  accent?: BrandedEmailAccent
  footer?: string
}): string {
  const colors = brandedEmailColors(options.accent)
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;background:#f6f7f3;color:#18372d;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f7f3;padding:36px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dce5df;border-radius:16px;overflow:hidden;">
          <tr><td style="background:${colors.header};padding:24px 32px;color:#ffffff;">
            <div style="font-size:19px;font-weight:700;letter-spacing:-0.3px;">QuorumWorks</div>
            <div style="margin-top:7px;color:${colors.headerText};font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">${escapeHtml(options.category)}</div>
          </td></tr>
          <tr><td style="padding:34px 32px 30px;">
            <div style="display:inline-block;padding:6px 10px;border-radius:999px;background:${colors.tint};color:${colors.accent};font-size:11px;font-weight:700;letter-spacing:0.7px;text-transform:uppercase;">${escapeHtml(options.badge)}</div>
            <h1 style="margin:20px 0 12px;color:#18372d;font-size:25px;line-height:1.25;">${escapeHtml(options.title)}</h1>
            <div style="color:#52665d;font-size:15px;line-height:1.6;">${options.contentHtml}</div>
          </td></tr>
          <tr><td style="border-top:1px solid #e5ebe7;padding:18px 32px;color:#78877f;font-size:12px;">${escapeHtml(options.footer ?? 'QuorumWorks | Community decisions, made clear.')}<!-- QW_BUILD_INFO --></td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}
import { buildInfo as defaultBuildInfo, type BuildInfo } from '../build-info.generated.js'
export { defaultBuildInfo as coreBuildInfo }
export type EmailConfig = {
  provider?: string
  from?: string
  smtpHost?: string
  smtpPort?: string
  smtpUser?: string
  smtpPassword?: string
  cloudflareAccountId?: string
  cloudflareApiToken?: string
}

export interface WorkerEmailBinding {
  send(message: {
    to: string
    from: string
    subject: string
    html: string
    text: string
  }): Promise<{ messageId: string }>
}
export type EmailSender = (message: EmailMessage, from: string) => Promise<void>

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing email configuration: ${name}`)
  return value
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ??
      character,
  )
}

export function addBuildInfoFooter(message: EmailMessage, info: BuildInfo): EmailMessage {
  const commitUrl = (hash: string) =>
    /^[\da-f]{7,40}$/i.test(hash)
      ? `https://github.com/QuorumWorks/quorum-works-core/commit/${hash}`
      : null
  const serverUrl = commitUrl(info.serverGitHash)
  const frontendUrl = commitUrl(info.frontendGitHash)
  const line = `QuorumWorks app ${info.version} | Backend ${info.serverVersion} | Server git ${info.serverGitHash} | Frontend ${info.frontendVersion} | Frontend git ${info.frontendGitHash}`
  const htmlLine = `App ${escapeHtml(info.version)} | Backend ${escapeHtml(info.serverVersion)} | Server git ${serverUrl ? `<a href="${serverUrl}">${escapeHtml(info.serverGitHash)}</a>` : escapeHtml(info.serverGitHash)} | Frontend ${escapeHtml(info.frontendVersion)} | Frontend git ${frontendUrl ? `<a href="${frontendUrl}">${escapeHtml(info.frontendGitHash)}</a>` : escapeHtml(info.frontendGitHash)}`
  const infoFooter = `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #e5ebe7;color:#78877f;font-size:10px;line-height:1.5;">${htmlLine}</div>`
  return {
    ...message,
    html: message.html.includes('<!-- QW_BUILD_INFO -->')
      ? message.html.replace('<!-- QW_BUILD_INFO -->', infoFooter)
      : `${message.html}<hr>${infoFooter}`,
    text: `${message.text}\n\nQuorumWorks ${line}${serverUrl ? `\nServer commit: ${serverUrl}` : ''}${frontendUrl ? `\nFrontend commit: ${frontendUrl}` : ''}`,
  }
}

export async function sendEmail(
  message: EmailMessage,
  config: EmailConfig,
  binding?: WorkerEmailBinding,
  smtpSender?: EmailSender,
  info: BuildInfo = defaultBuildInfo,
): Promise<void> {
  const stampedMessage = addBuildInfoFooter(message, info)
  const from = required(config.from, 'EMAIL_FROM')
  const provider = config.provider ?? 'smtp'
  if (provider === 'cloudflare-binding') {
    if (!binding) throw new Error('Cloudflare Email binding is not available in this runtime')
    await binding.send({ ...stampedMessage, from })
    return
  }
  if (provider === 'cloudflare-api') {
    const accountId = required(config.cloudflareAccountId, 'CLOUDFLARE_ACCOUNT_ID')
    const token = required(config.cloudflareApiToken, 'CLOUDFLARE_EMAIL_API_TOKEN')
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: stampedMessage.to,
          subject: stampedMessage.subject,
          html: stampedMessage.html,
          text: stampedMessage.text,
        }),
      },
    )
    if (!response.ok) throw new Error(`Cloudflare Email Service returned HTTP ${response.status}`)
    return
  }
  if (provider === 'smtp') {
    if (!smtpSender) throw new Error('SMTP sending is available only in the container runtime')
    await smtpSender(stampedMessage, from)
    return
  }
  throw new Error(`Unsupported EMAIL_PROVIDER: ${provider}`)
}

export function renderMagicLink(
  email: string,
  link: string,
  code?: string,
  role: 'admin' | 'representative' = 'representative',
): EmailMessage {
  const admin = role === 'admin'
  const accent: BrandedEmailAccent = 'green'
  const colors = brandedEmailColors(accent)
  const safeLink = escapeHtml(link)
  const codeHtml = code
    ? `<p style="margin:20px 0 8px;">Or enter this one-time sign-in code:</p><div style="display:inline-block;padding:10px 16px;border-radius:8px;background:#f4f6f2;color:#18372d;font-size:24px;font-weight:700;letter-spacing:5px;">${escapeHtml(code)}</div>`
    : ''
  const codeText = code ? `\n\nOr enter this one-time sign-in code: ${code}` : ''
  return {
    to: email,
    subject: admin ? 'Your QuorumWorks admin sign-in link' : 'Your QuorumWorks sign-in link',
    html: renderBrandedEmail({
      preheader: admin
        ? 'Secure access link for your QuorumWorks administrator account.'
        : 'Your secure QuorumWorks organization sign-in link.',
      category: admin ? 'Organization administration' : 'Community elections',
      badge: admin ? 'Administrator access' : 'Secure sign-in',
      title: admin ? 'Sign in to your organization' : 'Sign in to QuorumWorks',
      accent,
      contentHtml: `<p style="margin:0 0 24px;">Use the secure link below to continue to your organization.</p><p style="margin:0 0 24px;"><a href="${safeLink}" style="display:inline-block;padding:13px 20px;border-radius:9px;background:${colors.button};color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;">Continue to sign in</a></p>${codeHtml}<p style="margin:24px 0 0;color:#66766e;font-size:13px;">This link and code expire in 15 minutes and can only be used once. If you did not request this email, you can ignore it.</p>`,
    }),
    text: `Sign in to QuorumWorks: ${link}${codeText}\n\nThe link and code expire in 15 minutes and can only be used once.`,
  }
}

export function renderVoteSubmissionConfirmation(
  email: string,
  details: {
    electionName: string
    ballotName: string
    votes: Array<{
      propertyAddress: string
      submittedByProxy: boolean
      selections: Array<{ question: string; options: string[] }>
    }>
  },
): EmailMessage {
  const votesHtml = details.votes
    .map((vote) => {
      const selectionHtml = vote.selections
        .map(
          (selection) =>
            `<li><strong>${escapeHtml(selection.question)}</strong><br>${selection.options.map(escapeHtml).join(', ')}</li>`,
        )
        .join('')
      const heading = vote.submittedByProxy ? 'Proxy vote for' : 'Vote for'
      return `<section style="margin:18px 0;padding:16px 18px;border:1px solid #e5ebe7;border-radius:10px;background:#fbfcfb;"><h3 style="margin:0 0 10px;color:#18372d;font-size:16px;">${heading}: ${escapeHtml(vote.propertyAddress)}</h3><ul style="margin:0;padding-left:20px;">${selectionHtml}</ul></section>`
    })
    .join('')
  const votesText = details.votes
    .map((vote) => {
      const heading = vote.submittedByProxy ? 'Proxy vote for' : 'Vote for'
      const selections = vote.selections
        .map((selection) => `${selection.question}: ${selection.options.join(', ')}`)
        .join('\n')
      return `${heading} ${vote.propertyAddress}\n${selections}`
    })
    .join('\n\n')
  return {
    to: email,
    subject: `Ballot submitted: ${details.ballotName}`,
    html: renderBrandedEmail({
      preheader: `Your ballot for ${details.ballotName} has been recorded.`,
      category: 'Community elections',
      badge: 'Vote receipt',
      title: 'Your ballot was submitted',
      contentHtml: `<p style="margin:0 0 20px;">Your ballot submission has been recorded.</p><p style="margin:0 0 22px;"><strong>Election:</strong> ${escapeHtml(details.electionName)}<br><strong>Ballot:</strong> ${escapeHtml(details.ballotName)}</p>${votesHtml}`,
      footer: 'QuorumWorks · Keep this message as your ballot receipt.',
    }),
    text: `Your ballot submission has been recorded.\n\nElection: ${details.electionName}\nBallot: ${details.ballotName}\n\n${votesText}`,
  }
}

export function renderProxyAssignmentConfirmation(
  email: string,
  details: {
    electionName: string
    propertyAddress: string
    proxyChoice: string
    scope: 'voting' | 'quorum_only'
  },
): EmailMessage {
  const quorumOnly = details.scope === 'quorum_only'
  const explanation = quorumOnly
    ? 'Your property will count toward the election quorum. This choice does not authorize anyone to cast votes for your property.'
    : `You authorized ${details.proxyChoice} to cast votes for your property if you do not attend the meeting.`
  return {
    to: email,
    subject: `Proxy accepted: ${details.electionName}`,
    html: renderBrandedEmail({
      preheader: `Your proxy choice for ${details.electionName} has been recorded.`,
      category: 'Community elections',
      badge: 'Proxy confirmation',
      title: 'Your proxy has been accepted',
      contentHtml: `<p style="margin:0 0 20px;">Your proxy submission has been recorded for <strong>${escapeHtml(details.electionName)}</strong>.</p><p style="margin:0 0 12px;"><strong>Property:</strong> ${escapeHtml(details.propertyAddress)}</p><p style="margin:0 0 20px;"><strong>Your selection:</strong> ${escapeHtml(details.proxyChoice)}</p><p style="margin:0;">${escapeHtml(explanation)}</p>`,
      footer: 'QuorumWorks · Keep this message as your proxy receipt.',
    }),
    text: `Your proxy has been accepted for ${details.electionName}.\n\nProperty: ${details.propertyAddress}\nYour selection: ${details.proxyChoice}\n\n${explanation}`,
  }
}
