import nodemailer from 'nodemailer'
import type { EmailConfig, EmailMessage } from './index.js'

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing email configuration: ${name}`)
  return value
}

export async function sendSmtpEmail(
  message: EmailMessage,
  from: string,
  config: EmailConfig,
): Promise<void> {
  const port = Number(config.smtpPort ?? 465)
  const transporter = nodemailer.createTransport({
    host: required(config.smtpHost, 'SMTP_HOST'),
    port,
    secure: port === 465,
    auth: config.smtpUser
      ? { user: config.smtpUser, pass: required(config.smtpPassword, 'SMTP_PASSWORD') }
      : undefined,
  })
  await transporter.sendMail({ from, ...message })
}
