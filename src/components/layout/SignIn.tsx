import { useState, type FormEvent } from 'react'
import { Inp } from '../ui/Input'
import { Alert, CodeForm, SubmitBtn } from '../ui/CodeForm'
import { PlainPage } from './PlainPage'
import { answerCode, sendCode } from '../../lib/auth'
import { LOOKS_LIKE_EMAIL, wordsFor } from '../../lib/refusalWords'

// RFC 0119 — the one screen a signed-out person sees: an address, then the
// code sent to it. No password to choose, forget or leak. The account is made
// the first time an address asks, so there is no separate sign-up.

const HELD = 'An account moved away from this address in the last 7 days, so nobody else can use it yet. '
  + 'If that was you, sign in with the new address. If it was not, use the link in the email we sent you.'

interface Sent { id: string; email: string }

// A phone may drop this page while the person reads the email, so the question
// the code answers outlives a reload, for as long as the code itself does.
const SENT_KEY = 'tekio-code'
const CODE_LIVES_MS = 10 * 60_000

function readSent(): Sent | null {
  try {
    const sent = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? 'null') as Sent & { at: number } | null
    return sent && Date.now() - sent.at < CODE_LIVES_MS ? sent : null
  } catch {
    return null
  }
}

function keepSent(sent: Sent | null) {
  try {
    if (sent) sessionStorage.setItem(SENT_KEY, JSON.stringify({ ...sent, at: Date.now() }))
    else sessionStorage.removeItem(SENT_KEY)
  } catch { /* no storage: only a reload is worse off */ }
}

export function SignIn() {
  const [sent, setSent] = useState(readSent)
  const [email, setEmail] = useState(sent?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const address = email.trim()

  const send = async (to: string) => {
    const next = { id: await sendCode(to), email: to }
    keepSent(next)
    setSent(next)
  }

  const start = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !LOOKS_LIKE_EMAIL.test(address)) return
    setBusy(true)
    setProblem(null)
    try {
      await send(address)
    } catch (err) {
      setProblem(wordsFor(err).text)
    } finally {
      setBusy(false)
    }
  }

  const startOver = () => {
    keepSent(null)
    setSent(null)
  }

  return (
    <PlainPage under="Tells you what's missing.">
      {sent ? (
        <CodeForm
          email={sent.email}
          submit="Sign in"
          submitting="Signing in…"
          // The page starts again from here, signed in.
          onCode={async code => { await answerCode(sent.id, code); keepSent(null) }}
          onResend={() => send(sent.email)}
          onOther={startOver}
          taken={HELD}
        />
      ) : (
        <form onSubmit={start} className="flex flex-col gap-3" noValidate>
          <Inp
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {problem && <Alert>{problem}</Alert>}
          <SubmitBtn busy={busy} busyLabel="Sending…" disabled={!LOOKS_LIKE_EMAIL.test(address)}>Send code</SubmitBtn>
          <p className="text-[11px] text-ink-3 leading-[1.4]">
            New here? The same code makes your account.
          </p>
        </form>
      )}
    </PlainPage>
  )
}
