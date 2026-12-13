import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { createNodeDatabase } from './db/factory.js'
import { closeExpiredBallots } from './scheduling.js'
import { sendSmtpEmail } from './email/smtp.js'
import { logBackgroundError } from './logging.js'

const driver = process.env.DATABASE_DRIVER ?? 'sqlite'
const db = await createNodeDatabase(driver, process.env.DATABASE_URL)
const app = createApp(db, {
  email: {
    provider: process.env.EMAIL_PROVIDER,
    from: process.env.EMAIL_FROM,
    smtpHost: process.env.SMTP_HOST,
    smtpPort: process.env.SMTP_PORT,
    smtpUser: process.env.SMTP_USER,
    smtpPassword: process.env.SMTP_PASSWORD,
    cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    cloudflareApiToken: process.env.CLOUDFLARE_EMAIL_API_TOKEN,
  },
  smtpSender: (message, from) =>
    sendSmtpEmail(message, from, {
      smtpHost: process.env.SMTP_HOST,
      smtpPort: process.env.SMTP_PORT,
      smtpUser: process.env.SMTP_USER,
      smtpPassword: process.env.SMTP_PASSWORD,
    }),
  adminEmails: process.env.ADMIN_EMAILS,
  representativeEmails: process.env.REPRESENTATIVE_EMAILS,
  publicUrl: process.env.PUBLIC_URL,
  logLevel: process.env.LOG_LEVEL === 'debug' ? 'debug' : 'info',
})
const port = Number(process.env.PORT ?? 8789)
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.info(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'server_started',
      port: info.port,
    }),
  )
})
setInterval(
  () =>
    closeExpiredBallots(db).catch((error) =>
      logBackgroundError(
        'scheduled_ballot_close_failed',
        error,
        process.env.LOG_LEVEL === 'debug' ? 'debug' : 'info',
      ),
    ),
  60_000,
).unref()
