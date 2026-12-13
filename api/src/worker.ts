import { createApp } from './app.js'
import { createWorkerDatabase } from './db/worker.js'
import { closeExpiredBallots } from './scheduling.js'

export default {
  fetch(
    request: Request,
    env: {
      DB: D1Database
      EMAIL: import('./email/index.js').WorkerEmailBinding
      EMAIL_FROM?: string
      ADMIN_EMAILS?: string
      REPRESENTATIVE_EMAILS?: string
      PUBLIC_URL?: string
      EMAIL_PROVIDER?: string
      LOG_LEVEL?: string
      CLOUDFLARE_ACCOUNT_ID?: string
      CLOUDFLARE_EMAIL_API_TOKEN?: string
    },
  ) {
    const db = createWorkerDatabase(env.DB)
    return createApp(db, {
      d1: env.DB,
      binding: env.EMAIL,
      email: {
        provider: env.EMAIL_PROVIDER ?? 'cloudflare-binding',
        from: env.EMAIL_FROM,
        cloudflareAccountId: env.CLOUDFLARE_ACCOUNT_ID,
        cloudflareApiToken: env.CLOUDFLARE_EMAIL_API_TOKEN,
      },
      adminEmails: env.ADMIN_EMAILS,
      representativeEmails: env.REPRESENTATIVE_EMAILS,
      publicUrl: env.PUBLIC_URL ?? 'https://quorumworks.online',
      logLevel: env.LOG_LEVEL === 'debug' ? 'debug' : 'info',
      structuredLogs: true,
    }).fetch(request)
  },
  async scheduled(_controller: ScheduledController, env: { DB: D1Database }) {
    await closeExpiredBallots(createWorkerDatabase(env.DB))
  },
}
