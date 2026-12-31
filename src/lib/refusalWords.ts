import { Refused } from './api'
import { waitFor } from './utils'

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
      case 'UNDO_ENDED': return { text: 'This link no longer works. It was used already, or it is older than 7 days.' }
    }
  }
  // A request that nothing came back from ends in a TypeError. Whatever else is
  // left here is an answer, and then the connection works.
  return { text: err instanceof TypeError
    ? 'No answer from the server. Check your connection and try again.'
    : 'Tekiō\'s server has a problem right now. It is not your connection. Try again later.' }
}

export const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
