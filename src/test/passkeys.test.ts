// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// RFC 0119 step 4: what happens around the browser's own window. The API and
// the browser are both invented.

const browser = vi.hoisted(() => ({
  browserSupportsWebAuthn: vi.fn(() => true),
  browserSupportsWebAuthnAutofill: vi.fn(async () => true),
  platformAuthenticatorIsAvailable: vi.fn(async () => true),
  startAuthentication: vi.fn(async (_asked: object): Promise<object> => ({ id: 'one', clientExtensionResults: { some: 1 } })),
  startRegistration: vi.fn(async (_asked: object): Promise<object> => ({ id: 'new', clientExtensionResults: { credProps: {} } })),
  WebAuthnAbortService: { cancelCeremony: vi.fn() },
}))
vi.mock('@simplewebauthn/browser', () => browser)
const post = vi.hoisted(() => vi.fn())
vi.mock('../lib/api', () => ({ api: { POST: post }, body: (x: unknown) => x, done: (x: unknown) => x }))

const { addPasskey, confirmWithPasskey, offerInField, shouldOffer, signInWithPasskey } = await import('../lib/passkeys')

const named = (name: string) => Object.assign(new Error(name), { name })
const calls = () => post.mock.calls.map(c => c[0].replace('/api/auth/v1/', ''))
const settle = () => vi.advanceTimersByTimeAsync(0)
const MINUTE = 60_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  // Its own, because Node 26 puts one that does not work in jsdom's way.
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) })
  post.mockImplementation(async () => ({ challenge: 'c', options: { challenge: 'c' } }))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('the browser’s window', () => {
  const ways = [
    ['signing in', signInWithPasskey, browser.startAuthentication, 'passkey'],
    ['“Is it you?”', confirmWithPasskey, browser.startAuthentication, 'account/passkeys/confirm'],
    ['adding one', addPasskey, browser.startRegistration, 'account/passkeys'],
  ] as const

  it.each(ways)('%s sends the answer, without what the browser adds to it', async (_, way, _window, path) => {
    expect(await way()).toBe(true)
    expect(calls()).toEqual([`${path}/start`, path])
    expect(post.mock.calls[1][1].body.clientExtensionResults).toEqual({})
  })

  it.each(ways)('%s: closing it is not a fault, and sends nothing', async (_, way, window, path) => {
    for (const name of ['NotAllowedError', 'AbortError']) {
      post.mockClear()
      window.mockRejectedValueOnce(named(name))
      expect(await way()).toBe(false)
      expect(calls()).toEqual([`${path}/start`])
    }
  })

  it.each(ways)('%s: anything else is said', async (_, way, window) => {
    window.mockRejectedValueOnce(named('SecurityError'))
    await expect(way()).rejects.toThrow('SecurityError')
  })
})

describe('passkeys in the address field', () => {
  const waiting = () => browser.startAuthentication.mockImplementation(() => new Promise(() => {}))
  const see = (state: string) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state as DocumentVisibilityState)
    document.dispatchEvent(new Event('visibilitychange'))
  }
  afterEach(() => { vi.restoreAllMocks() })

  it('are asked for again before the question is over, only while somebody looks', async () => {
    waiting()
    const stop = offerInField(() => {}, () => {})
    await settle()
    expect(browser.startAuthentication).toHaveBeenLastCalledWith(expect.objectContaining({ useBrowserAutofill: true }))
    await vi.advanceTimersByTimeAsync(4 * MINUTE)
    expect(calls()).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(calls()).toHaveLength(2)
    see('hidden')
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(calls()).toHaveLength(2)
    see('visible')
    await settle()
    expect(calls()).toHaveLength(3)
    stop()
    expect(browser.WebAuthnAbortService.cancelCeremony).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(calls()).toHaveLength(3)
  })

  it('sign in when one is picked, and are left alone where the browser cannot', async () => {
    browser.startAuthentication.mockImplementation(async () => ({ id: 'one' }))
    const signedIn = vi.fn()
    offerInField(signedIn, () => {})()
    await settle()
    expect(calls()).toEqual([])
    const stop = offerInField(signedIn, () => {})
    await settle()
    expect(signedIn).toHaveBeenCalledOnce()
    stop()
    post.mockClear()
    browser.browserSupportsWebAuthnAutofill.mockResolvedValueOnce(false)
    offerInField(signedIn, () => {})
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    expect(calls()).toEqual([])
  })

  it('say only that a picked one was refused, not that they could not be listed', async () => {
    const refused = vi.fn()
    post.mockRejectedValueOnce(new Error('network'))
    const stop = offerInField(() => {}, refused)
    await settle()
    expect(refused).not.toHaveBeenCalled()
    stop()
    browser.startAuthentication.mockImplementation(async () => ({ id: 'one' }))
    post.mockResolvedValueOnce({ options: {} }).mockRejectedValueOnce(new Error('refused'))
    const stopAgain = offerInField(() => {}, refused)
    await settle()
    expect(refused).toHaveBeenCalledOnce()
    stopAgain()
  })
})

describe('the offer', () => {
  it('comes once on each device', async () => {
    expect(await shouldOffer()).toBe(true)
    expect(await shouldOffer()).toBe(false)
  })

  it('does not come where nothing can be remembered', async () => {
    vi.stubGlobal('localStorage', undefined)
    expect(await shouldOffer()).toBe(false)
  })

  it('does not come where the device holds none, and is not used up by that', async () => {
    browser.platformAuthenticatorIsAvailable.mockResolvedValueOnce(false)
    expect(await shouldOffer()).toBe(false)
    expect(await shouldOffer()).toBe(true)
  })
})
