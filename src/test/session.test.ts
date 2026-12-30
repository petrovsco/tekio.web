import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KnownError } from '../lib/knownError'

// RFC 0119: the API decides who is signed in. The app may only end the session
// here on SIGNED_OUT, and renews its key without ever signing anybody out.

const fetched = vi.fn<(request: Request) => Promise<Response>>()
vi.stubGlobal('fetch', (request: Request) => fetched(request))
const lock = vi.fn(async (_name: string, use: () => Promise<unknown>) => use())
Object.defineProperty(navigator, 'locks', { value: { request: lock }, configurable: true })

const { api, body, Refused } = await import('../lib/api')
const { onSignedOut } = await import('../lib/session')

const answer = (status: number, json: unknown) =>
  new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } })
const asked = () => fetched.mock.calls.map(([r]) => `${r.method} ${new URL(r.url).pathname}`)

const ended = vi.fn()
let off = () => {}
beforeEach(() => { off = onSignedOut(ended) })
afterEach(() => { off(); fetched.mockReset(); ended.mockReset(); lock.mockClear(); vi.useRealTimers() })

describe('what ends the session here', () => {
  const start = () => body(api.GET('/api/start')).then(() => null, (e: unknown) => e)

  it('SIGNED_OUT does, and is nothing to report', async () => {
    fetched.mockResolvedValue(answer(401, { error: 'The sign-in said no.', code: 'SIGNED_OUT' }))
    const thrown = await start()
    expect(ended).toHaveBeenCalledOnce()
    expect(thrown).toBeInstanceOf(Refused)
    expect(thrown).toBeInstanceOf(KnownError)
  })

  it.each([
    ['a sign-in that did not answer', 503, { error: 'Try again.', code: 'UNAVAILABLE' }],
    ['a request the sign-in would not take', 403, { error: 'No.', code: 'NOT_ALLOWED' }],
    ['a 401 with no word on the session', 401, { error: 'Not signed in.' }],
    ['a fault', 500, { error: 'Something went wrong.' }],
  ])('%s does not', async (_, status, said) => {
    fetched.mockResolvedValue(answer(status, said))
    expect(await start()).toBeInstanceOf(Error)
    expect(ended).not.toHaveBeenCalled()
  })

  it('no connection does not', async () => {
    fetched.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await start()).toBeInstanceOf(TypeError)
    expect(ended).not.toHaveBeenCalled()
  })

  it('sends no key of its own: the browser sends the cookie', async () => {
    fetched.mockResolvedValue(answer(200, {}))
    await start()
    expect(fetched.mock.calls[0][0].headers.has('authorization')).toBe(false)
  })
})

describe('the daily renewal of the key', () => {
  // The time of the last check is the module's own, so each test loads it anew.
  const fresh = async () => {
    vi.resetModules()
    return import('../lib/auth')
  }

  it('asks for a new key only when one is due', async () => {
    fetched.mockImplementation(async r => answer(200, r.method === 'GET' ? { userId: 'u', renewalDue: false } : {}))
    await (await fresh()).checkSession()
    expect(asked()).toEqual(['GET /api/auth/v1/session'])

    fetched.mockReset()
    fetched.mockImplementation(async r => answer(200, r.method === 'GET' ? { userId: 'u', renewalDue: true } : {}))
    await (await fresh()).checkSession()
    expect(asked()).toEqual(['GET /api/auth/v1/session', 'POST /api/auth/v1/session/renew'])
  })

  it('asks inside the lock, so a second tab finds the work done', async () => {
    lock.mockImplementationOnce(async () => undefined)
    await (await fresh()).checkSession()
    expect(lock).toHaveBeenCalledWith('tekio-session', expect.any(Function))
    expect(fetched).not.toHaveBeenCalled()
  })

  it('waits five minutes between checks', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    fetched.mockImplementation(async () => answer(200, { userId: 'u', renewalDue: false }))
    const { checkSession } = await fresh()
    await checkSession()
    await checkSession()
    expect(fetched).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 5 * 60_000)
    await checkSession()
    expect(fetched).toHaveBeenCalledTimes(2)
  })

  it('says nothing when it gets no answer', async () => {
    fetched.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect((await fresh()).checkSession()).resolves.toBeUndefined()
  })
})
