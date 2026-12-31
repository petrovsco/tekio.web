import { useRef, useState, type FormEvent } from 'react'
import { Btn } from '../ui/Button'
import { Inp } from '../ui/Input'
import { Icon } from '../ui/Icon'
import { answerCode, sendCode } from '../../lib/auth'
import { Refused } from '../../lib/api'
import { waitFor } from '../../lib/utils'

// RFC 0119 — the one screen a signed-out person sees: an address, then the
// code sent to it. No password to choose, forget or leak. The account is made
// the first time an address asks, so there is no separate sign-up.

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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

/** What the sign-in said, in the app's words. `ended` when the code in hand is
 *  worth nothing any more. */
function wordsFor(err: unknown): { text: string; ended?: boolean } {
  if (err instanceof Refused) {
    switch (err.code) {
      case 'EMAIL_NOT_VALID': return { text: 'That is not a full email address.' }
      case 'EMAIL_NOT_SENT': return { text: 'The email could not be sent. Try again in a moment.' }
      case 'TOO_MANY_CODES': return { text: `You can ask for another code in ${waitFor(err.waitSeconds ?? 60)}.` }
      case 'WRONG_CODE': return err.triesLeft
        ? { text: `That is not the code. ${err.triesLeft} ${err.triesLeft === 1 ? 'try' : 'tries'} left.` }
        : { text: 'That is not the code, and it was the last try. Ask for a new one.', ended: true }
      case 'CODE_ENDED': return { text: 'That code no longer works. Ask for a new one.', ended: true }
    }
  }
  // A request that nothing came back from ends in a TypeError. Whatever else is
  // left here is an answer, and then the connection works.
  return { text: err instanceof TypeError
    ? 'No answer from the server. Check your connection and try again.'
    : 'Tekiō\'s server has a problem right now. It is not your connection. Try again later.' }
}

export function SignIn() {
  const [sent, setSent] = useState(readSent)
  const [email, setEmail] = useState(sent?.email ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'sending' | 'checking' | null>(null)
  const [problem, setProblem] = useState<{ text: string; ended?: boolean } | null>(null)
  const codeField = useRef<HTMLInputElement>(null)

  const address = email.trim()
  const digits = code.replace(/\D/g, '')

  const send = async (to: string) => {
    if (busy) return
    setBusy('sending')
    setProblem(null)
    try {
      const next = { id: await sendCode(to), email: to }
      keepSent(next)
      setSent(next)
      setCode('')
      codeField.current?.focus()
    } catch (err) {
      setProblem(wordsFor(err))
    } finally {
      setBusy(null)
    }
  }

  const answer = async (typed: string) => {
    if (busy || !sent) return
    setBusy('checking')
    setProblem(null)
    try {
      await answerCode(sent.id, typed)
      // The page starts again from here, signed in; the button stays busy.
      keepSent(null)
    } catch (err) {
      const why = wordsFor(err)
      setProblem(why)
      setBusy(null)
      // Typing replaces a wrong code; a tap still corrects one digit of it.
      if (!why.ended) codeField.current?.select()
    }
  }

  const typeCode = (value: string) => {
    setCode(value)
    const typed = value.replace(/\D/g, '')
    // The eighth digit sends it, typed or filled in by the phone.
    if (typed.length === 8 && typed !== digits) void answer(typed)
  }

  const startOver = () => {
    keepSent(null)
    setSent(null)
    setCode('')
    setProblem(null)
  }

  const alert = problem && <p className="text-xs text-ink leading-[1.4]" role="alert">{problem.text}</p>

  return (
    <div className="min-h-svh flex flex-col items-center justify-center px-4 bg-paper">
      <div className="w-full max-w-[340px] flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-[15px] font-bold tracking-[0.14em] text-ink">TEKIŌ</p>
          <p className="text-xs text-ink-2 leading-[1.4]">Tells you what's missing.</p>
        </div>

        {sent ? (
          <form
            onSubmit={(e: FormEvent) => { e.preventDefault(); void answer(digits) }}
            className="flex flex-col gap-3"
            noValidate
          >
            <p className="text-sm text-ink leading-[1.4]" role="status">
              We sent a code to <span className="font-semibold break-words">{sent.email}</span>.
            </p>
            <Inp
              ref={codeField}
              label="Code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={e => typeCode(e.target.value)}
              placeholder="1234 5678"
              disabled={problem?.ended}
              className="!text-[19px] font-bold tabular-nums tracking-[0.08em] placeholder:font-normal"
            />
            {alert}
            {problem?.ended ? (
              <SubmitBtn type="button" busy={busy === 'sending'} busyLabel="Sending…" onClick={() => send(sent.email)}>
                Send a new code
              </SubmitBtn>
            ) : (
              <SubmitBtn busy={busy === 'checking'} busyLabel="Signing in…" disabled={digits.length !== 8}>
                Sign in
              </SubmitBtn>
            )}
            <p className="text-[11px] text-ink-3 leading-[1.4]">
              It works for 10 minutes, on this device only. If it does not come, look in spam.
            </p>
            <div className="flex justify-between">
              <Btn type="button" variant="ghost" onClick={startOver} disabled={busy !== null} className="!px-0">
                Use a different address
              </Btn>
              {!problem?.ended && (
                <Btn type="button" variant="ghost" onClick={() => send(sent.email)} disabled={busy !== null} className="!px-0">
                  Send a new code
                </Btn>
              )}
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e: FormEvent) => { e.preventDefault(); if (LOOKS_LIKE_EMAIL.test(address)) void send(address) }}
            className="flex flex-col gap-3"
            noValidate
          >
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
            {alert}
            <SubmitBtn busy={busy === 'sending'} busyLabel="Sending…" disabled={!LOOKS_LIKE_EMAIL.test(address)}>
              Send code
            </SubmitBtn>
            <p className="text-[11px] text-ink-3 leading-[1.4]">
              New here? The same code makes your account.
            </p>
          </form>
        )}
      </div>
    </div>
  )
}

/** The screen's one solid button, with its own word while it waits. */
function SubmitBtn({ busy, busyLabel, disabled, children, ...props }: {
  busy: boolean
  busyLabel: string
  disabled?: boolean
  type?: 'button'
  onClick?: () => void
  children: string
}) {
  return (
    <Btn type="submit" {...props} disabled={busy || disabled} className="inline-flex items-center justify-center gap-1.5">
      {busy && <Icon name="spinner" size={13} className="animate-spin" />}
      {busy ? busyLabel : children}
    </Btn>
  )
}
