// The calls of our own sign-in (RFC 0119), in their own chunk: none of them is
// needed for the first paint of a returning visitor.
import { api, body, done } from './api'
import { sessionChanged } from './session'

/** Emails an 8-digit code, and returns what it is answered with. The answer is
 *  the same whether or not the address has an account. */
export const sendCode = async (email: string): Promise<string> =>
  (await body(api.POST('/api/auth/v1/codes', { body: { email } }))).id

/** Signs this device in, and opens the account the first time. */
export async function answerCode(id: string, code: string): Promise<void> {
  await body(api.POST('/api/auth/v1/codes/{id}', { params: { path: { id } }, body: { code } }))
  sessionChanged()
}

/** Ends the session on this device only. */
export async function signOut(): Promise<void> {
  await done(api.DELETE('/api/auth/v1/session'))
  sessionChanged()
}

/** The account's address and the devices signed in to it. */
export const loadAccount = () => body(api.GET('/api/auth/v1/account'))
export type Account = Awaited<ReturnType<typeof loadAccount>>

export const endDevice = (id: string) => done(api.DELETE('/api/auth/v1/account/sessions/{id}', { params: { path: { id } } }))
export const endOtherDevices = () => done(api.DELETE('/api/auth/v1/account/sessions'))

const CHECK_EVERY_MS = 5 * 60_000
let checkedAt = 0

/** Asks whether the session still stands, and takes a new key when one is due,
 *  which is once a day. One tab at a time, and the question is asked inside the
 *  lock, so a tab that waited finds the work done. A check that gets no answer
 *  changes nothing: the key in use goes on working. */
export async function checkSession(): Promise<void> {
  if (Date.now() - checkedAt < CHECK_EVERY_MS) return
  checkedAt = Date.now()
  await navigator.locks.request('tekio-session', async () => {
    const { renewalDue } = await body(api.GET('/api/auth/v1/session'))
    if (renewalDue) await body(api.POST('/api/auth/v1/session/renew'))
  }).catch(() => {})
}

/** Checks now, and each time the app is looked at again. */
export function keepSession() {
  void checkSession()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkSession()
  })
}
