import { routePath } from 'hono/route'
import type { MiddlewareHandler } from 'hono'
import type { AppBindings } from './app.js'

type LogLevel = 'info' | 'debug'

function write(
  level: 'info' | 'warn' | 'error',
  event: string,
  fields: Record<string, unknown>,
  structured = false,
): void {
  const defaultMessages: Record<string, string> = {
    request_completed: 'Request completed',
    request_failed: 'Request failed with a server error',
    request_rejected: 'Request was rejected',
    unhandled_error: 'Unhandled request error',
  }
  const message =
    typeof fields.message === 'string' ? fields.message : (defaultMessages[event] ?? event)
  const record = { ...fields, message, event }
  const output = structured ? record : JSON.stringify(record)
  if (level === 'error') console.error(output)
  else if (level === 'warn') console.warn(output)
  else console.info(output)
}

export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  message: string,
  fields: Record<string, unknown> = {},
): void {
  write(level, event, { ...fields, message }, true)
}

export function safeRouteName(c: Parameters<MiddlewareHandler<AppBindings>>[0]): string {
  try {
    const matched = routePath(c, -1)
    if (matched && matched !== '*') return matched
  } catch {
    /* Use a safe route group for unmatched paths. */
  }
  return c.req.path.split('/').slice(0, 3).join('/') || '/'
}

async function responseErrorCode(response: Response): Promise<string | undefined> {
  if (!response.headers.get('content-type')?.includes('application/json')) return undefined
  try {
    const body = (await response.clone().json()) as { error?: unknown }
    return typeof body.error === 'string' && /^[a-z0-9_]{1,64}$/i.test(body.error)
      ? body.error
      : undefined
  } catch {
    return undefined
  }
}

export function requestLoggingMiddleware(
  logLevel: LogLevel = 'info',
  structured = false,
): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const requestId = crypto.randomUUID()
    c.set('requestId', requestId)
    c.header('X-Request-ID', requestId)
    const startedAt = Date.now()
    await next()

    const status = c.res.status
    if (status >= 400) {
      write(
        status >= 500 ? 'error' : 'warn',
        status >= 500 ? 'request_failed' : 'request_rejected',
        {
          requestId,
          method: c.req.method,
          route: safeRouteName(c),
          status,
          errorCode: await responseErrorCode(c.res),
          durationMs: Date.now() - startedAt,
        },
        structured,
      )
    } else if (logLevel === 'debug') {
      write(
        'info',
        'request_completed',
        {
          requestId,
          method: c.req.method,
          route: safeRouteName(c),
          status,
          durationMs: Date.now() - startedAt,
        },
        structured,
      )
    }
  }
}

function safeErrorMessage(message: string): string {
  return message
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/([?&](?:token|code|key|password|secret)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{12,}\b/g, '[redacted-credential]')
    .replace(/\b[a-f\d]{32,}\b/gi, '[redacted-token]')
    .replace(/\b(bearer\s+)\S+/gi, '$1[redacted]')
    .replace(/(password|token|secret|authorization)(\s*[:=]\s*)[^\s,;]+/gi, '$1$2[redacted]')
    .slice(0, 500)
}

export function errorLogFields(error: unknown): { errorName: string; errorMessage: string } {
  const exception = error instanceof Error ? error : new Error(String(error))
  return {
    errorName: exception.name.slice(0, 80),
    errorMessage: safeErrorMessage(exception.message),
  }
}

export function logRequestError(
  error: unknown,
  context: { requestId: string; method: string; route: string },
  logLevel: LogLevel = 'info',
  structured = false,
): void {
  const exception = error instanceof Error ? error : new Error('Unknown error')
  const code =
    typeof (error as { code?: unknown } | null)?.code === 'string'
      ? (error as { code: string }).code.slice(0, 64)
      : undefined
  const databaseError =
    /^(SQLITE_|ER_|23\d{3}|42\d{3})/i.test(code ?? '') ||
    /sqlite|postgres|mysql|kysely|databaseerror/i.test(exception.name)
  const fields: Record<string, unknown> = {
    ...context,
    message: databaseError
      ? 'Unhandled database error'
      : `Unhandled request error: ${safeErrorMessage(exception.message)}`,
    errorName: exception.name.slice(0, 80),
    ...(code ? { errorCode: code } : {}),
    ...(!databaseError ? { errorMessage: safeErrorMessage(exception.message) } : {}),
  }
  if (logLevel === 'debug' && !databaseError) {
    if (exception.stack)
      fields.stack = exception.stack.split('\n').slice(1, 7).map(safeErrorMessage)
  }
  write('error', 'unhandled_error', fields, structured)
}

export function logBackgroundError(
  event: string,
  error: unknown,
  logLevel: LogLevel = 'info',
): void {
  logRequestError(error, { requestId: 'background', method: 'SYSTEM', route: event }, logLevel)
}
