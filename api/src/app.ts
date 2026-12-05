import { Hono } from 'hono'
import type { Kysely } from 'kysely'
import type { Database } from './db/types.js'
import { makeElectionRoutes } from './routes/elections.js'
import { makeBallotRoutes } from './routes/ballots.js'
import { makePropertyRoutes } from './routes/properties.js'
import { makePublicRoutes } from './routes/public.js'
import { makeAuthRoutes } from './routes/auth.js'
import { requireRole, sessionMiddleware } from './auth.js'
import { logRequestError, requestLoggingMiddleware, safeRouteName } from './logging.js'
import type { EmailConfig, EmailSender, WorkerEmailBinding } from './email/index.js'
import { buildInfo, type BuildInfo } from './build-info.generated.js'

export type AppBindings = {
  Variables: { db: Kysely<Database>; requestId: string; admin?: { id: string; email: string; role: 'admin' | 'representative' } }
}

export function createApp(db: Kysely<Database>, config: { email?: EmailConfig; binding?: WorkerEmailBinding; smtpSender?: EmailSender; d1?: D1Database; adminEmails?: string; representativeEmails?: string; publicUrl?: string; logLevel?: 'info' | 'debug'; buildInfo?: BuildInfo } = {}) {
  const app = new Hono<AppBindings>()
  const logLevel = config.logLevel ?? 'info'
  const appBuildInfo = config.buildInfo ?? buildInfo
  app.use('*', requestLoggingMiddleware(logLevel))
  app.get('/health', (c) => c.json({ status: 'ok' }))
  app.get('/api/v1/build-info', (c) => c.json(appBuildInfo))
  app.use('*', async (c, next) => {
    c.set('db', db)
    await next()
  })
  app.use('/api/v1/*', sessionMiddleware())
  app.route('/api/v1/auth', makeAuthRoutes(config.email ?? {}, config.binding, config.smtpSender, config.adminEmails, config.representativeEmails, config.publicUrl, appBuildInfo))
  app.use('/api/v1/elections', requireRole('admin'))
  app.use('/api/v1/elections/*', requireRole('admin'))
  app.use('/api/v1/ballots/*', requireRole('admin'))
  app.use('/api/v1/properties/*', requireRole('admin'))
  app.route('/api/v1/elections', makeElectionRoutes(config.d1))
  app.route('/api/v1/ballots', makeBallotRoutes(config.d1))
  app.route('/api/v1', makePropertyRoutes(config.d1))
  app.route('/api/v1/public', makePublicRoutes(config.d1, appBuildInfo, config.email ?? {}, config.binding, config.smtpSender))
  app.onError((error, c) => {
    logRequestError(error, { requestId: c.get('requestId'), method: c.req.method, route: safeRouteName(c) }, logLevel)
    return c.json({ error: 'internal_error', message: 'An unexpected error occurred.' }, 500)
  })
  app.notFound((c) => c.json({ error: 'not_found' }, 404))
  return app
}
