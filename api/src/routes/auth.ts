import { Hono } from 'hono'
import { sql } from 'kysely'
import { createLoginSession, digest, logoutSession } from '../auth.js'
import {
  renderMagicLink,
  sendEmail,
  type EmailConfig,
  type EmailSender,
  type WorkerEmailBinding,
} from '../email/index.js'
import type { AppBindings } from '../app.js'
import type { BuildInfo } from '../build-info.generated.js'
import { CODE_PREFIXES, compactCode, groupCode, normalizeLoginCode } from '../code-formats.js'

type AuthEnv = AppBindings & {
  Variables: AppBindings['Variables'] & {
    admin?: { id: string; email: string; role: 'admin' | 'representative' }
  }
}

const LOGIN_CODE_LIMIT = 5

function makeLoginCode(): string {
  const word = new Uint32Array(1)
  do {
    crypto.getRandomValues(word)
  } while (word[0]! >= 4_290_000_000)
  const payload = String(word[0]! % 10_000_000).padStart(7, '0')
  return groupCode(`${CODE_PREFIXES.login}${payload}`)
}

function hashesMatch(candidate: string, expected: string): boolean {
  if (candidate.length !== expected.length) return false
  let mismatch = 0
  for (let index = 0; index < candidate.length; index++)
    mismatch |= candidate.charCodeAt(index) ^ expected.charCodeAt(index)
  return mismatch === 0
}

export function makeAuthRoutes(
  config: EmailConfig,
  binding?: WorkerEmailBinding,
  smtpSender?: EmailSender,
  adminEmails = '',
  representativeEmails = '',
  publicUrl = 'http://localhost:5173',
  buildInfo?: BuildInfo,
) {
  const routes = new Hono<AuthEnv>()
  routes.get('/me', (c) => {
    c.header('Cache-Control', 'no-store, max-age=0')
    return c.json({ user: c.get('admin') ?? null })
  })
  routes.post('/request', async (c) => {
    const body = await c.req.json<{ email?: string }>().catch(() => ({}) as { email?: string })
    const email = body.email?.trim().toLowerCase()
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return c.json({ error: 'invalid_email' }, 400)
    const db = c.get('db')
    const admins = adminEmails
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
    const representatives = representativeEmails
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
    const existing = await db
      .selectFrom('admins')
      .selectAll()
      .where('email', '=', email)
      .executeTakeFirst()
    const role =
      existing?.role ??
      (admins.includes(email) ? 'admin' : representatives.includes(email) ? 'representative' : null)
    if (role) {
      const token = [...crypto.getRandomValues(new Uint8Array(32))]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
      const code = makeLoginCode()
      const now = new Date()
      await db
        .updateTable('magic_links')
        .set({ used_at: now.toISOString() })
        .where('email', '=', email)
        .where('used_at', 'is', null)
        .execute()
      await db
        .insertInto('magic_links')
        .values({
          id: crypto.randomUUID(),
          email,
          role,
          token_hash: await digest(token),
          code_hash: await digest(compactCode(code)),
          code_attempts: 0,
          expires_at: new Date(now.getTime() + 15 * 60000).toISOString(),
          used_at: null,
        })
        .execute()
      const link = `${publicUrl.replace(/\/$/, '')}/admin/auth/verify?token=${token}`
      await sendEmail(
        renderMagicLink(email, link, code, role),
        config,
        binding,
        smtpSender,
        buildInfo,
      )
    }
    return c.json({ sent: true })
  })

  routes.post('/verify', async (c) => {
    const body = await c.req
      .json<{ token?: string; email?: string; code?: string }>()
      .catch(() => ({}) as { token?: string; email?: string; code?: string })
    const db = c.get('db')
    const now = new Date().toISOString()
    let link
    if (typeof body.token === 'string' && /^[a-f\d]{64}$/i.test(body.token)) {
      link = await db
        .selectFrom('magic_links')
        .selectAll()
        .where('token_hash', '=', await digest(body.token))
        .executeTakeFirst()
    } else if (typeof body.email === 'string' && typeof body.code === 'string') {
      const email = body.email.trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(email))
        return c.json(
          { error: 'invalid_code', message: 'Enter the email address that received the code.' },
          400,
        )
      const code = normalizeLoginCode(body.code)
      if (!code)
        return c.json({ error: 'invalid_code', message: 'Enter the code from your email.' }, 400)
      const candidate = await db
        .selectFrom('magic_links')
        .selectAll()
        .where('email', '=', email)
        .where('used_at', 'is', null)
        .where('expires_at', '>', now)
        .where('code_hash', 'is not', null)
        .where('code_attempts', '<', LOGIN_CODE_LIMIT)
        .orderBy('expires_at', 'desc')
        .executeTakeFirst()
      if (!candidate || !hashesMatch(await digest(code), candidate.code_hash ?? '')) {
        if (candidate) {
          await db
            .updateTable('magic_links')
            .set({ code_attempts: sql<number>`code_attempts + 1` })
            .where('id', '=', candidate.id)
            .where('used_at', 'is', null)
            .where('expires_at', '>', now)
            .where('code_attempts', '<', LOGIN_CODE_LIMIT)
            .execute()
        }
        return c.json(
          {
            error: 'invalid_code',
            message: 'That code is invalid or expired. Request a new sign-in email.',
          },
          401,
        )
      }
      link = candidate
    } else {
      return c.json(
        {
          error: 'invalid_link',
          message: 'Open the sign-in link or enter the code from your email.',
        },
        400,
      )
    }
    if (!link || link.used_at || link.expires_at <= now)
      return c.json(
        {
          error: 'expired_link',
          message: 'This sign-in link or code has expired or was already used. Request a new one.',
        },
        401,
      )
    let admin = await db
      .selectFrom('admins')
      .selectAll()
      .where('email', '=', link.email)
      .executeTakeFirst()
    if (!admin) {
      admin = {
        id: crypto.randomUUID(),
        email: link.email,
        role: link.role,
        created_at: new Date().toISOString(),
      }
      await db.insertInto('admins').values(admin).execute()
    }
    const consumed = await db
      .updateTable('magic_links')
      .set({ used_at: new Date().toISOString() })
      .where('id', '=', link.id)
      .where('used_at', 'is', null)
      .where('expires_at', '>', new Date().toISOString())
      .executeTakeFirst()
    if (Number(consumed.numUpdatedRows) !== 1) return c.json({ error: 'expired_link' }, 401)
    await createLoginSession(c, admin.id, publicUrl.startsWith('https://'))
    return c.json({ user: { id: admin.id, email: admin.email, role: admin.role } })
  })

  routes.post('/logout', async (c) => {
    await logoutSession(c)
    return c.json({ loggedOut: true })
  })
  return routes
}
