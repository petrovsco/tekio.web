// What the page learns about its session (RFC 0119). The session's key is in a
// cookie that no script can read, so nothing here knows whether somebody is
// signed in: the app asks for its rows, and the API's answer says.

const listeners = new Set<() => void>()

/** Called when the API says that this device's session is over: ended from
 *  another device, signed out in another tab, or never there. */
export function onSignedOut(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function signedOut() {
  listeners.forEach(fn => fn())
}

// Made on first use, because the tests read this file with no tabs around.
let channel: BroadcastChannel | undefined
const tabs = () => (channel ??= new BroadcastChannel('tekio-session'))

/** Called when another tab of this browser signs in or out. */
export function onOtherTab(fn: () => void): () => void {
  tabs().addEventListener('message', fn)
  return () => tabs().removeEventListener('message', fn)
}

/** Somebody signed in or out here. Every tab starts again from a clean page,
 *  so no one's rows stay in memory behind another person's session. */
export function sessionChanged() {
  tabs().postMessage(null)
  window.location.reload()
}
