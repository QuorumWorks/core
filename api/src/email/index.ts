export type EmailMessage = { to: string; subject: string; html: string; text: string }
import { buildInfo as defaultBuildInfo, type BuildInfo } from '../build-info.generated.js'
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
  send(message: { to: string; from: string; subject: string; html: string; text: string }): Promise<{ messageId: string }>
}
export type EmailSender = (message: EmailMessage, from: string) => Promise<void>

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing email configuration: ${name}`)
  return value
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)
}

function addBuildInfoFooter(message: EmailMessage, info: BuildInfo): EmailMessage {
  const commitUrl = (hash: string) => /^[\da-f]{7,40}$/i.test(hash)
    ? `https://github.com/QuorumWorks/quorum-works-core/commit/${hash}`
    : null
  const serverUrl = commitUrl(info.serverGitHash)
  const frontendUrl = commitUrl(info.frontendGitHash)
  const line = `QuorumWorks app ${info.version} | Backend ${info.serverVersion} | Server git ${info.serverGitHash} | Frontend ${info.frontendVersion} | Frontend git ${info.frontendGitHash}`
  const htmlLine = `App ${escapeHtml(info.version)} | Backend ${escapeHtml(info.serverVersion)} | Server git ${serverUrl ? `<a href="${serverUrl}">${escapeHtml(info.serverGitHash)}</a>` : escapeHtml(info.serverGitHash)} | Frontend ${escapeHtml(info.frontendVersion)} | Frontend git ${frontendUrl ? `<a href="${frontendUrl}">${escapeHtml(info.frontendGitHash)}</a>` : escapeHtml(info.frontendGitHash)}`
  return {
    ...message,
    html: `${message.html}<hr><p style="color:#59685e;font-size:12px">QuorumWorks ${htmlLine}</p>`,
    text: `${message.text}\n\nQuorumWorks ${line}${serverUrl ? `\nServer commit: ${serverUrl}` : ''}${frontendUrl ? `\nFrontend commit: ${frontendUrl}` : ''}`,
  }
}

export async function sendEmail(message: EmailMessage, config: EmailConfig, binding?: WorkerEmailBinding, smtpSender?: EmailSender, info: BuildInfo = defaultBuildInfo): Promise<void> {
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
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: stampedMessage.to, subject: stampedMessage.subject, html: stampedMessage.html, text: stampedMessage.text }),
    })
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

export function renderMagicLink(email: string, link: string, code?: string): EmailMessage {
  const codeHtml = code ? `<p>Or enter this one-time sign-in code:</p><p style="font-size:24px;font-weight:700;letter-spacing:5px">${code}</p>` : ''
  const codeText = code ? `\n\nOr enter this one-time sign-in code: ${code}` : ''
  return {
    to: email,
    subject: 'Your QuorumWorks sign-in link',
    html: `<p>Use the link below to sign in to QuorumWorks.</p><p><a href="${link}">Sign in</a></p>${codeHtml}<p>The link and code expire in 15 minutes and can only be used once.</p>`,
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
  const votesHtml = details.votes.map(vote => {
    const selectionHtml = vote.selections.map(selection =>
      `<li><strong>${escapeHtml(selection.question)}</strong><br>${selection.options.map(escapeHtml).join(', ')}</li>`,
    ).join('')
    const heading = vote.submittedByProxy ? 'Proxy vote for' : 'Vote for'
    return `<section><h3>${heading}: ${escapeHtml(vote.propertyAddress)}</h3><ul>${selectionHtml}</ul></section>`
  }).join('')
  const votesText = details.votes.map(vote => {
    const heading = vote.submittedByProxy ? 'Proxy vote for' : 'Vote for'
    const selections = vote.selections.map(selection => `${selection.question}: ${selection.options.join(', ')}`).join('\n')
    return `${heading} ${vote.propertyAddress}\n${selections}`
  }).join('\n\n')
  return {
    to: email,
    subject: `Ballot submitted: ${details.ballotName}`,
    html: `<p>Your ballot submission has been recorded.</p><p><strong>Election:</strong> ${escapeHtml(details.electionName)}<br><strong>Ballot:</strong> ${escapeHtml(details.ballotName)}</p>${votesHtml}`,
    text: `Your ballot submission has been recorded.\n\nElection: ${details.electionName}\nBallot: ${details.ballotName}\n\n${votesText}`,
  }
}
