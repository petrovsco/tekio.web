// The app's door to the API (RFC 0094 step 4): the typed client, and the one
// place an answer becomes a value or a throw. The domain files in ./db/ call it
// as each domain moves off the direct database queries, so the app writes
// through the same routes the phone apps and the agent will.
import { createTekioClient } from '../api/client'
import { KnownError } from './knownError'
import { signedOut } from './session'

export const api = createTekioClient({
  baseUrl: typeof location === 'undefined' ? '' : location.origin,
  // The browser sends the session's cookie by itself (RFC 0119).
  token: () => null,
})

/** A no from the sign-in (RFC 0119). `code` says why, and the screen that
 *  asked has its own words for each. */
export class Refused extends KnownError {
  readonly code: string
  readonly triesLeft?: number
  readonly waitSeconds?: number
  constructor(said: { error?: unknown; code: string; triesLeft?: number; waitSeconds?: number }) {
    super(typeof said.error === 'string' ? said.error : said.code)
    this.code = said.code
    this.triesLeft = said.triesLeft
    this.waitSeconds = said.waitSeconds
  }
}

interface Answer<T> {
  data?: T
  error?: unknown
  response: Response
}

/** An entry the API refused for what it holds comes back as a 400 carrying the
 *  reason, and throws as the `KnownError` the database layer would have thrown,
 *  so the toast reads the same. The sign-in's own refusals carry a code, and
 *  only SIGNED_OUT among them ends the session here: no other answer, and no
 *  silence, may sign anybody out. Anything else is a failure worth reporting. */
function refusal({ error, response }: Answer<unknown>): Error {
  const said = error as { error?: unknown; code?: unknown } | undefined
  const reason = said?.error
  if (typeof said?.code === 'string') {
    if (response.status === 401 && said.code === 'SIGNED_OUT') signedOut()
    return new Refused({ ...said, code: said.code })
  }
  if (response.status === 400 && typeof reason === 'string') return new KnownError(reason)
  const path = response.url ? new URL(response.url).pathname : 'the API'
  return new Error(`${path} answered ${response.status}`)
}

/** The answer's body, or a throw. */
export async function body<T>(call: Promise<Answer<T>>): Promise<T> {
  const answer = await call
  if (!answer.response.ok || answer.data === undefined) throw refusal(answer)
  return answer.data
}

/** Nothing to return: a 204, or a throw. */
export async function done(call: Promise<Answer<unknown>>): Promise<void> {
  const answer = await call
  if (!answer.response.ok) throw refusal(answer)
}
