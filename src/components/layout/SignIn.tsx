import { useEffect, useState, type FormEvent } from 'react'
import { Inp } from '../ui/Input'
import { Btn } from '../ui/Button'
import { Alert, CodeForm, SubmitBtn } from '../ui/CodeForm'
import { PlainPage } from './PlainPage'
import { answerCode, sendCode } from '../../lib/auth'
import { addPasskey, offerInField, passkeysWork, shouldOffer, signInWithPasskey } from '../../lib/passkeys'
import { LOOKS_LIKE_EMAIL, wordsFor } from '../../lib/refusalWords'
import { sessionChanged } from '../../lib/session'

// RFC 0119 — the one screen a signed-out person sees: an address, then the
// code sent to it. No password to choose, forget or leak. The account is made
// the first time an address asks, so there is no separate sign-up. A passkey is
// the quick way back in: picked in the address field, or with the button.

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
  const [busy, setBusy] = useState<'sending' | 'passkey' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  /** Signed in with a code, and asked once about a passkey for the next time. */
  const [offer, setOffer] = useState(false)
  /** Goes up when the address field has to list the passkeys again: the button
   *  takes the browser's one question away from it. */
  const [round, setRound] = useState(0)
  const address = email.trim()
  const asking = sent === null

  useEffect(() => {
    if (!asking) return
    return offerInField(sessionChanged, err => setProblem(wordsFor(err).text))
  }, [asking, round])

  const send = async (to: string) => {
    const next = { id: await sendCode(to), email: to }
    keepSent(next)
    setSent(next)
  }

  const start = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !LOOKS_LIKE_EMAIL.test(address)) return
    setBusy('sending')
    setProblem(null)
    try {
      await send(address)
    } catch (err) {
      setProblem(wordsFor(err).text)
    } finally {
      setBusy(null)
    }
  }

  const usePasskey = async () => {
    setBusy('passkey')
    setProblem(null)
    try {
      // The button stays busy until the page starts again.
      if (await signInWithPasskey()) return sessionChanged()
    } catch (err) {
      setProblem(wordsFor(err).text)
    }
    setBusy(null)
    setRound(n => n + 1)
  }

  const startOver = () => {
    keepSent(null)
    setSent(null)
  }

  if (offer) return <OfferPasskey />

  return (
    <PlainPage under="Tells you what's missing.">
      {sent ? (
        <CodeForm
          email={sent.email}
          submit="Sign in"
          submitting="Signing in…"
          onCode={async code => {
            await answerCode(sent.id, code)
            keepSent(null)
            if (await shouldOffer()) setOffer(true)
            // The page starts again from here, signed in.
            else sessionChanged()
          }}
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
            autoComplete="email webauthn"
            autoFocus
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {problem && <Alert>{problem}</Alert>}
          <SubmitBtn busy={busy === 'sending'} busyLabel="Sending…" disabled={busy !== null || !LOOKS_LIKE_EMAIL.test(address)}>Send code</SubmitBtn>
          {passkeysWork() && (
            <Btn type="button" variant="secondary" disabled={busy !== null} onClick={usePasskey}>
              {busy === 'passkey' ? 'Waiting for your passkey…' : 'Use a passkey'}
            </Btn>
          )}
          <p className="text-[11px] text-ink-3 leading-[1.4]">
            New here? The same code makes your account.
          </p>
        </form>
      )}
    </PlainPage>
  )
}

/** Right after a sign-in with a code, when the API asks for no other proof.
 *  Whatever the answer, the person is signed in already. */
function OfferPasskey() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const add = async () => {
    setBusy(true)
    setProblem(null)
    try {
      if (await addPasskey()) return sessionChanged()
    } catch (err) {
      setProblem(wordsFor(err).text)
    }
    setBusy(false)
  }

  return (
    <PlainPage under="You are signed in.">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink leading-[1.4]">Skip the code next time?</p>
        <p className="text-xs text-ink-2 leading-[1.4]">
          With a passkey, your finger, face or screen lock signs you in on this device. Codes go on working.
        </p>
        {problem && <Alert>{problem}</Alert>}
        <SubmitBtn type="button" busy={busy} busyLabel="Adding…" onClick={add}>Add a passkey</SubmitBtn>
        <Btn type="button" variant="ghost" disabled={busy} onClick={sessionChanged}>Not now</Btn>
        <p className="text-[11px] text-ink-3 leading-[1.4]">You can add one later in My account.</p>
      </div>
    </PlainPage>
  )
}
