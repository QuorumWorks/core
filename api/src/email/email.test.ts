import test from 'node:test'
import assert from 'node:assert/strict'
import { renderMagicLink, sendEmail, type EmailConfig } from './index.js'

test('magic link template includes a text and HTML link', () => {
  const message = renderMagicLink(
    'owner@example.test',
    'https://example.test/admin/auth/verify?token=abc',
  )
  assert.match(message.html, /href="https:\/\/example\.test/)
  assert.match(message.text, /token=abc/)
})

test('Cloudflare binding provider sends the rendered message', async () => {
  const message = renderMagicLink('admin@example.test', 'https://example.test/sign-in')
  let called = false
  await sendEmail(
    message,
    { provider: 'cloudflare-binding', from: 'elections@example.test' },
    {
      send: async (payload) => {
        called = payload.to === message.to
        return { messageId: 'test-id' }
      },
    },
  )
  assert.equal(called, true)
})

test('Cloudflare REST provider uses the account email API', async () => {
  const originalFetch = globalThis.fetch
  let called = false
  globalThis.fetch = async (input, init) => {
    called =
      String(input).endsWith('/accounts/account-test/email/sending/send') && init?.method === 'POST'
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }
  try {
    const config: EmailConfig = {
      provider: 'cloudflare-api',
      from: 'elections@example.test',
      cloudflareAccountId: 'account-test',
      cloudflareApiToken: 'test-token',
    }
    await sendEmail(renderMagicLink('admin@example.test', 'https://example.test/sign-in'), config)
    assert.equal(called, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('SMTP delivery is delegated to the container sender', async () => {
  const message = renderMagicLink('admin@example.test', 'https://example.test/sign-in')
  let called = false
  await sendEmail(
    message,
    { provider: 'smtp', from: 'elections@example.test' },
    undefined,
    async (payload, from) => {
      called = payload.to === message.to && from === 'elections@example.test'
    },
  )
  assert.equal(called, true)
})
