import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { MiddlewareHandler } from 'hono'
import type { AppBindings } from './app.js'

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function sessionMiddleware(): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const raw = getCookie(c, 'qw_session')
    if (raw) {
      const session = await c
        .get('db')
        .selectFrom('sessions')
        .innerJoin('admins', 'admins.id', 'sessions.admin_id')
        .select([
          'admins.id as id',
          'admins.email as email',
          'admins.role as role',
          'sessions.expires_at as expires_at',
        ])
        .where('sessions.token_hash', '=', await digest(raw))
        .executeTakeFirst()
      if (session && session.expires_at > new Date().toISOString())
        c.set('admin', { id: session.id, email: session.email, role: session.role })
    }
    await next()
  }
}

export function requireRole(
  ...roles: Array<'admin' | 'representative'>
): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const admin = c.get('admin')
    if (!admin || !roles.includes(admin.role)) return c.json({ error: 'unauthorized' }, 401)
    await next()
  }
}

export async function createLoginSession(
  c: Parameters<MiddlewareHandler<AppBindings>>[0],
  adminId: string,
  isSecure: boolean,
) {
  const token = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  const now = new Date()
  await c
    .get('db')
    .insertInto('sessions')
    .values({
      id: crypto.randomUUID(),
      admin_id: adminId,
      token_hash: await digest(token),
      expires_at: new Date(now.getTime() + 7 * 86400000).toISOString(),
      created_at: now.toISOString(),
    })
    .execute()
  setCookie(c, 'qw_session', token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 7 * 86400,
  })
}

export async function logoutSession(c: Parameters<MiddlewareHandler<AppBindings>>[0]) {
  const raw = getCookie(c, 'qw_session')
  if (raw)
    await c
      .get('db')
      .deleteFrom('sessions')
      .where('token_hash', '=', await digest(raw))
      .execute()
  deleteCookie(c, 'qw_session', { path: '/' })
}

export { digest }
