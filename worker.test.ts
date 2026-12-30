// @vitest-environment node
import { describe, expect, it } from 'vitest'
import worker from './worker'

// The app's front door at Cloudflare. Invented credentials, for this test only.
const USER = 'reviewer'
const PASS = 'invented-password'
const SCRIPT = '/assets/index-abc123.js'

const ASSETS = {
  fetch: async (request: Request) => new URL(request.url).pathname === SCRIPT
    ? new Response('script', { headers: { 'Content-Type': 'text/javascript' } })
    : new Response('the app', { headers: { 'Content-Type': 'text/html' } }),
}
const API = { fetch: async (request: Request) => Response.json({ asked: request.url, method: request.method }) }

const ask = (path: string, init: RequestInit = {}, user = USER, pass = PASS) =>
  worker.fetch(new Request(`https://app.test${path}`, init), { ASSETS, API, BASIC_AUTH_USER: user, BASIC_AUTH_PASSWORD: pass })
const signIn = (user = USER, pass = PASS) => ({ method: 'POST', body: new URLSearchParams({ u: user, p: pass }) })
const cookieOf = (r: Response) => (r.headers.get('Set-Cookie') ?? '').split(';')[0]

describe('the front door', () => {
  it('shows the sign-in page to a stranger, on every path but the API', async () => {
    for (const path of ['/', '/index.html', SCRIPT]) {
      const r = await ask(path)
      expect(r.status).toBe(401)
      expect(await r.text()).toContain('TEKIŌ')
    }
  })

  it('passes /api/ on ungated, as it came', async () => {
    const r = await ask('/api/weights?a=1', { method: 'POST', body: '{}' })
    expect(await r.json()).toEqual({ asked: 'https://app.test/api/weights?a=1', method: 'POST' })
  })

  it('signs in, back to the same page, with a cookie that does not carry the password', async () => {
    const r = await ask('/?x=1', signIn())
    expect(r.status).toBe(303)
    expect(r.headers.get('Location')).toBe('/?x=1')
    expect(r.headers.get('Set-Cookie')).toMatch(/^tekio_stg=[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400$/)
    const page = await ask('/', { headers: { cookie: cookieOf(r) } })
    expect(await page.text()).toBe('the app')
    expect(page.headers.get('X-Robots-Tag')).toBe('noindex')
    // the form posted again by someone already signed in
    expect((await ask('/', { ...signIn(), headers: { cookie: cookieOf(r) } })).status).toBe(303)
  })

  it('turns wrong credentials away, and everybody when none are set', async () => {
    expect(await (await ask('/', signIn(USER, 'wrong'))).text()).toContain('Incorrect credentials')
    expect((await ask('/', signIn('', ''), '', '')).status).toBe(401)
  })

  it('lets a browser keep a hashed file, and never the page that answers for one that is gone', async () => {
    const headers = { cookie: cookieOf(await ask('/', signIn())) }
    expect((await ask(SCRIPT, { headers })).headers.get('Cache-Control')).toContain('immutable')
    expect((await ask('/assets/gone-000000.js', { headers })).headers.get('Cache-Control')).toBeNull()
  })

  it('sends plain HTTP to HTTPS', async () => {
    const r = await worker.fetch(new Request('http://app.test/a?b=1'), { ASSETS, API })
    expect(r.status).toBe(308)
    expect(r.headers.get('Location')).toBe('https://app.test/a?b=1')
  })
})
