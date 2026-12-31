// Health data is kept only with the person's yes (RFC 0120), and the API is what
// asks for it: it refuses the first health entry with CONSENT_NEEDED. The
// question comes up over whatever was being saved, and after a yes the same
// entry is sent again, so no form knows about any of it.
import { create } from 'zustand'
import { api } from './api'
import { NotAgreed } from './knownError'

interface Asking {
  /** What was not saved, said if the answer is no. */
  why: string
  answer: (agreed: boolean) => void
}

/** The question on the screen, if one is. */
export const useConsentAsked = create<{ asking: Asking | null }>(() => ({ asking: null }))

// An import saves many entries at once: they share one question. An entry sent
// before the yes and refused after it is sent again without a second one.
let question: Promise<boolean> | null = null
let agreed = false

/** The yes was given or taken back, here or in Settings. */
export const setAgreed = (yes: boolean) => { agreed = yes }

function ask(why: string): Promise<boolean> {
  question ??= new Promise<boolean>(answer => useConsentAsked.setState({ asking: { why, answer } }))
    .finally(() => {
      question = null
      useConsentAsked.setState({ asking: null })
    })
  return question
}

/** Why the API waits for a yes, or null for any other answer. */
async function waitsFor(response: Response): Promise<string | null> {
  if (response.status !== 403) return null
  const said: { code?: unknown; error?: unknown } | null = await response.clone().json().catch(() => null)
  return said?.code === 'CONSENT_NEEDED' ? String(said.error) : null
}

// A sent request's body is gone, so each write keeps a copy until it is answered.
const copies = new WeakMap<Request, Request>()

api.use({
  onRequest({ request }) {
    if (request.method !== 'GET') copies.set(request, request.clone())
  },
  async onResponse({ request, response }) {
    let latest = response
    for (let why = await waitsFor(latest); why !== null; why = await waitsFor(latest)) {
      if (!agreed && !(await ask(why))) throw new NotAgreed(why)
      latest = await fetch(copies.get(request)!.clone())
      // Refused again: the yes was taken back somewhere else.
      if (latest.status === 403) agreed = false
    }
    return latest
  },
})
