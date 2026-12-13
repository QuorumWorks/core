import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { MiddlewareHandler } from 'hono'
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
  Variables: {
    db: Kysely<Database>
    requestId: string
    tenantContext?: unknown
    admin?: { id: string; email: string; role: 'admin' | 'representative' }
  }
}

export type CoreRequestContext = { db: Kysely<Database>; tenant?: unknown }

export type CoreAuthAdapter = {
  authenticate(
    request: Request,
    tenant?: unknown,
  ): Promise<{ id: string; email: string; role: 'admin' | 'representative' } | null>
  routes?: Hono<AppBindings>
}

export type CreateAppConfig = {
  email?: EmailConfig
  binding?: WorkerEmailBinding
  smtpSender?: EmailSender
  d1?: D1Database
  adminEmails?: string
  representativeEmails?: string
  publicUrl?: string
  logLevel?: 'info' | 'debug'
  structuredLogs?: boolean
  buildInfo?: BuildInfo
  resolveRequestContext?: (request: Request) => Promise<CoreRequestContext>
  authAdapter?: CoreAuthAdapter
  beforeElectionOpen?: (event: { electionId: string }, tenant?: unknown) => Promise<void>
  onElectionClosed?: (
    event: { electionId: string; closedAt: string },
    tenant?: unknown,
  ) => Promise<void>
}

export function createApp(db: Kysely<Database>, config: CreateAppConfig = {}) {
  const app = new Hono<AppBindings>()
  const logLevel = config.logLevel ?? 'info'
  const structuredLogs = config.structuredLogs ?? false
  const appBuildInfo = config.buildInfo ?? buildInfo
  app.use('*', requestLoggingMiddleware(logLevel, structuredLogs))
  app.get('/health', (c) => c.json({ status: 'ok' }))
  app.get('/api/v1/build-info', (c) => c.json(appBuildInfo))
  app.use('*', async (c, next) => {
    const requestContext = await config.resolveRequestContext?.(c.req.raw)
    c.set('db', requestContext?.db ?? db)
    if (requestContext?.tenant !== undefined) c.set('tenantContext', requestContext.tenant)
    await next()
  })
  const authMiddleware: MiddlewareHandler<AppBindings> = config.authAdapter
    ? async (c, next) => {
        const principal = await config.authAdapter!.authenticate(c.req.raw, c.get('tenantContext'))
        if (principal) c.set('admin', principal)
        await next()
      }
    : sessionMiddleware()
  app.use('/api/v1/*', authMiddleware)
  if (config.authAdapter?.routes) app.route('/api/v1/auth', config.authAdapter.routes)
  else if (!config.authAdapter)
    app.route(
      '/api/v1/auth',
      makeAuthRoutes(
        config.email ?? {},
        config.binding,
        config.smtpSender,
        config.adminEmails,
        config.representativeEmails,
        config.publicUrl,
        appBuildInfo,
      ),
    )
  app.use('/api/v1/elections', requireRole('admin'))
  app.use('/api/v1/elections/*', requireRole('admin'))
  app.use('/api/v1/ballots/*', requireRole('admin'))
  app.use('/api/v1/properties/*', requireRole('admin'))
  app.route(
    '/api/v1/elections',
    makeElectionRoutes(
      config.d1,
      config.onElectionClosed
        ? (event, tenant) => config.onElectionClosed!(event, tenant)
        : undefined,
      config.beforeElectionOpen
        ? (event, tenant) => config.beforeElectionOpen!(event, tenant)
        : undefined,
    ),
  )
  app.route('/api/v1/ballots', makeBallotRoutes(config.d1))
  app.route('/api/v1', makePropertyRoutes(config.d1))
  app.route(
    '/api/v1/public',
    makePublicRoutes(
      config.d1,
      appBuildInfo,
      config.email ?? {},
      config.binding,
      config.smtpSender,
    ),
  )
  app.onError((error, c) => {
    if (error instanceof HTTPException && error.status < 500) {
      return c.json({ error: error.status === 404 ? 'not_found' : 'request_failed' }, error.status)
    }
    logRequestError(
      error,
      { requestId: c.get('requestId'), method: c.req.method, route: safeRouteName(c) },
      logLevel,
      structuredLogs,
    )
    return c.json({ error: 'internal_error', message: 'An unexpected error occurred.' }, 500)
  })
  app.notFound((c) => c.json({ error: 'not_found' }, 404))
  return app
}
