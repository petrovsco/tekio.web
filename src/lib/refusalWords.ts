import { Refused } from './api'
import { waitFor } from './utils'

/** The browser's own no to a passkey, by the name it gives it. */
export class PasskeyFault extends Error {}

/** A no in the app's words. `next` when the code in hand is worth nothing any
 *  more: ask for another one, or for another address. */
export interface Problem { text: string; next?: 'code' | 'address' }

/** What the sign-in said (RFC 0119). `taken` is what EMAIL_TAKEN means on the
 *  screen that asked. */
export function wordsFor(err: unknown, taken = 'Another account has that address.'): Problem {
  if (err instanceof Refused) {
    switch (err.code) {
      case 'EMAIL_NOT_VALID': return { text: 'That is not a full email address.' }
      case 'EMAIL_NOT_SENT': return { text: 'The email could not be sent. Try again in a moment.' }
      case 'EMAIL_TAKEN': return { text: taken, next: 'address' }
      case 'TOO_MANY_CODES': return { text: `You can ask for another code in ${waitFor(err.waitSeconds ?? 60)}.` }
      case 'WRONG_CODE': return err.triesLeft
        ? { text: `That is not the code. ${err.triesLeft} ${err.triesLeft === 1 ? 'try' : 'tries'} left.` }
        : { text: 'That is not the code, and it was the last try. Ask for a new one.', next: 'code' }
      case 'CODE_ENDED': return { text: 'That code no longer works. Ask for a new one.', next: 'code' }
      case 'PASSKEY_REFUSED': return { text: 'That passkey was not accepted. Use a code from your email instead.' }
      case 'TOO_MANY_PASSKEYS': return { text: 'An account has ten passkeys at most. Remove one first.' }
      case 'TOO_MANY_TRIES': return { text: `Too many tries. Use a code from your email, or wait ${waitFor(err.waitSeconds ?? 3600)}.` }
      case 'NAME_NOT_VALID': return { text: 'A name needs a letter or a number.' }
      case 'UNDO_ENDED': return { text: 'This link no longer works. It was used already, or it is older than 7 days.' }
    }
  }
  if (err instanceof PasskeyFault) {
    switch (err.message) {
      case 'InvalidStateError': return { text: 'This device already has a passkey for your account.' }
      case 'SecurityError': return { text: 'Passkeys do not work at this address.' }
      default: return { text: 'Your browser could not do that with a passkey. A code from your email still works.' }
    }
  }
  // A request that nothing came back from ends in a TypeError. Whatever else is
  // left here is an answer, and then the connection works.
  return { text: err instanceof TypeError
    ? 'No answer from the server. Check your connection and try again.'
    : 'Tekiō\'s server has a problem right now. It is not your connection. Try again later.' }
}

export const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
