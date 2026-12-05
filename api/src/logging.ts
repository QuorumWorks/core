import { routePath } from 'hono/route'
import type { MiddlewareHandler } from 'hono'
import type { AppBindings } from './app.js'

type LogLevel = 'info' | 'debug'

function write(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown>): void {
  const line = JSON.stringify({ timestamp: new Date().toISOString(), level, event, ...fields })
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.info(line)
}

export function safeRouteName(c: Parameters<MiddlewareHandler<AppBindings>>[0]): string {
  try {
    const matched = routePath(c, -1)
    if (matched && matched !== '*') return matched
  } catch { /* Use a safe route group for unmatched paths. */ }
  return c.req.path.split('/').slice(0, 3).join('/') || '/'
}

async function responseErrorCode(response: Response): Promise<string | undefined> {
  if (!response.headers.get('content-type')?.includes('application/json')) return undefined
  try {
    const body = await response.clone().json() as { error?: unknown }
    return typeof body.error === 'string' && /^[a-z0-9_]{1,64}$/i.test(body.error) ? body.error : undefined
  } catch {
    return undefined
  }
}

export function requestLoggingMiddleware(logLevel: LogLevel = 'info'): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const requestId = crypto.randomUUID()
    c.set('requestId', requestId)
    c.header('X-Request-ID', requestId)
    const startedAt = Date.now()
    await next()

    const status = c.res.status
    if (status >= 400) {
      write(status >= 500 ? 'error' : 'warn', status >= 500 ? 'request_failed' : 'request_rejected', {
        requestId,
        method: c.req.method,
        route: safeRouteName(c),
        status,
        errorCode: await responseErrorCode(c.res),
        durationMs: Date.now() - startedAt,
      })
    } else if (logLevel === 'debug') {
      write('info', 'request_completed', {
        requestId,
        method: c.req.method,
        route: safeRouteName(c),
        status,
        durationMs: Date.now() - startedAt,
      })
    }
  }
}

function safeErrorMessage(message: string): string {
  return message
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/([?&](?:token|code|key|password|secret)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/\b[a-f\d]{32,}\b/gi, '[redacted-token]')
    .replace(/\b(bearer\s+)\S+/gi, '$1[redacted]')
    .replace(/(password|token|secret|authorization)(\s*[:=]\s*)[^\s,;]+/gi, '$1$2[redacted]')
    .slice(0, 500)
}

export function logRequestError(error: unknown, context: { requestId: string; method: string; route: string }, logLevel: LogLevel = 'info'): void {
  const exception = error instanceof Error ? error : new Error('Unknown error')
  const code = typeof (error as { code?: unknown } | null)?.code === 'string'
    ? (error as { code: string }).code.slice(0, 64)
    : undefined
  const databaseError = /^(SQLITE_|ER_|23\d{3}|42\d{3})/i.test(code ?? '')
    || /sqlite|postgres|mysql|kysely|databaseerror/i.test(exception.name)
  const fields: Record<string, unknown> = {
    ...context,
    errorName: exception.name.slice(0, 80),
    ...(code ? { errorCode: code } : {}),
  }
  if (logLevel === 'debug' && !databaseError) {
    fields.errorMessage = safeErrorMessage(exception.message)
    if (exception.stack) fields.stack = exception.stack.split('\n').slice(1, 7).map(safeErrorMessage)
  }
  write('error', 'unhandled_error', fields)
}

export function logBackgroundError(event: string, error: unknown, logLevel: LogLevel = 'info'): void {
  logRequestError(error, { requestId: 'background', method: 'SYSTEM', route: event }, logLevel)
}
