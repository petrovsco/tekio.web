// Passkeys (RFC 0119 step 4): a finger, a face or a screen lock in place of a
// code. Apart from ./auth, so that only the screens that use one carry the
// library.
import {
  browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, platformAuthenticatorIsAvailable, startAuthentication,
  startRegistration, WebAuthnAbortService, type PublicKeyCredentialCreationOptionsJSON, type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser'
import { api, body, done } from './api'
import { PasskeyFault } from './refusalWords'

export const passkeysWork = browserSupportsWebAuthn

/** Waits for the person at the browser's own window. Closing it is no fault,
 *  and neither is another question taking its place: both answer null. The
 *  API reads no extensions, so none are sent. */
async function person<T extends object>(asked: Promise<T>) {
  try {
    return { ...await asked, clientExtensionResults: {} }
  } catch (err) {
    const name = err instanceof Error ? err.name : ''
    if (name === 'NotAllowedError' || name === 'AbortError') return null
    throw new PasskeyFault(name)
  }
}

/** Asks for a passkey and signs in with it. Returns whether somebody is signed
 *  in now. */
export async function signInWithPasskey(): Promise<boolean> {
  return send(await pick(false))
}

/** Asks for one passkey. `inField` waits quietly behind the address field,
 *  where the browser lists the ones it has. */
async function pick(inField: boolean) {
  const { options } = await body(api.POST('/api/auth/v1/passkey/start'))
  return person(startAuthentication({
    optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON, useBrowserAutofill: inField,
  }))
}

async function send(answer: Awaited<ReturnType<typeof pick>>): Promise<boolean> {
  if (!answer) return false
  await body(api.POST('/api/auth/v1/passkey', { body: answer }))
  return true
}

// The API's question lives 5 minutes.
const ASK_AGAIN_MS = 4.5 * 60_000

/** Lists the browser's passkeys under the address field for as long as the
 *  screen is there. Returns the way to stop. A person with a code never needs
 *  it, so what goes wrong before a passkey was picked is not said. */
export function offerInField(onSignedIn: () => void, onRefused: (err: unknown) => void): () => void {
  let over = false
  let askedAt = 0
  const ask = async () => {
    askedAt = Date.now()
    const answer = await pick(true).catch(() => null)
    if (over) return
    try {
      if (await send(answer)) onSignedIn()
    } catch (err) {
      onRefused(err)
    }
  }
  const due = () => {
    if (document.visibilityState === 'visible' && Date.now() - askedAt >= ASK_AGAIN_MS) void ask()
  }
  let timer: ReturnType<typeof setInterval> | undefined
  void browserSupportsWebAuthnAutofill().then(able => {
    if (!able || over) return
    void ask()
    timer = setInterval(due, 10_000)
    document.addEventListener('visibilitychange', due)
  })
  return () => {
    over = true
    clearInterval(timer)
    document.removeEventListener('visibilitychange', due)
    WebAuthnAbortService.cancelCeremony()
  }
}

/** "Is it you?", answered with a passkey of the account. */
export async function confirmWithPasskey(): Promise<boolean> {
  const options = await body(api.POST('/api/auth/v1/account/passkeys/confirm/start'))
  const answer = await person(startAuthentication({ optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON }))
  if (!answer) return false
  await done(api.POST('/api/auth/v1/account/passkeys/confirm', { body: answer }))
  return true
}

/** Makes one on this device, or on a phone or a key beside it. */
export async function addPasskey(): Promise<boolean> {
  const options = await body(api.POST('/api/auth/v1/account/passkeys/start'))
  const made = await person(startRegistration({ optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON }))
  if (!made) return false
  await body(api.POST('/api/auth/v1/account/passkeys', { body: made }))
  return true
}

export const renamePasskey = (id: string, name: string) =>
  done(api.PATCH('/api/auth/v1/account/passkeys/{id}', { params: { path: { id } }, body: { name } }))
export const removePasskey = (id: string) =>
  done(api.DELETE('/api/auth/v1/account/passkeys/{id}', { params: { path: { id } } }))

const OFFERED_KEY = 'tekio-passkey-offered'

/** Whether to offer one after a sign-in by code: once on each device, and only
 *  where the device itself can hold one. */
export async function shouldOffer(): Promise<boolean> {
  try {
    if (localStorage.getItem(OFFERED_KEY)) return false
    if (!passkeysWork() || !await platformAuthenticatorIsAvailable()) return false
    localStorage.setItem(OFFERED_KEY, '1')
    return true
  } catch {
    // Nowhere to remember it, and it would be offered every time.
    return false
  }
}
