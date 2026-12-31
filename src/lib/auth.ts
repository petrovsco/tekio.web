// The calls of our own sign-in (RFC 0119), in their own chunk: none of them is
// needed for the first paint of a returning visitor.
import { api, body, done } from './api'
import { sessionChanged } from './session'

/** Emails an 8-digit code, and returns what it is answered with. The answer is
 *  the same whether or not the address has an account. */
export const sendCode = async (email: string): Promise<string> =>
  (await body(api.POST('/api/auth/v1/codes', { body: { email } }))).id

/** Signs this device in, and opens the account the first time. The page has to
 *  start again after it, with `sessionChanged`. */
export async function answerCode(id: string, code: string): Promise<void> {
  await body(api.POST('/api/auth/v1/codes/{id}', { params: { path: { id } }, body: { code } }))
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

/** "Is it you?": emails a code to the account's own address. The API asks for
 *  it by refusing a change with FRESH_SIGN_IN_NEEDED; the right answer lets this
 *  device change the account for 10 minutes. */
export const sendConfirmCode = async (): Promise<string> => (await body(api.POST('/api/auth/v1/account/confirm'))).id
export const confirmItIsMe = (id: string, code: string) =>
  done(api.POST('/api/auth/v1/account/confirm/{id}', { params: { path: { id } }, body: { code } }))

/** Emails a code to the address the account should move to. */
export const sendChangeCode = async (email: string): Promise<string> =>
  (await body(api.POST('/api/auth/v1/account/email', { body: { email } }))).id
/** Moves the account there, and signs every other device out. */
export const changeEmail = (id: string, code: string) =>
  done(api.POST('/api/auth/v1/account/email/{id}', { params: { path: { id } }, body: { code } }))

/** Deletes the account and every row in it, and what this browser kept. */
export async function deleteAccount(): Promise<void> {
  await done(api.DELETE('/api/auth/v1/account'))
  try { localStorage.clear() } catch { /* nothing kept, then */ }
}

/** "It was not me", with the key from an email's link. Returns the address the
 *  account has from now on. */
export const undo = async (key: string): Promise<string> => (await body(api.POST('/api/auth/v1/undo', { body: { key } }))).email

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
