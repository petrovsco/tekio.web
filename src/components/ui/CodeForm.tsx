import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Btn } from './Button'
import { Inp } from './Input'
import { Icon } from './Icon'
import { wordsFor, type Problem } from '../../lib/refusalWords'

// RFC 0119 — the question an emailed code answers: to sign in, to say "it is
// me", or to prove a new address. The parent sends the first code.

interface CodeFormProps {
  /** Where the code went. */
  email: string
  /** Why it was sent, above the line that says where. */
  children?: ReactNode
  submit: string
  submitting: string
  /** Answers it. Once that is done the parent draws something else. */
  onCode: (code: string) => Promise<void>
  /** Sends another one. */
  onResend: () => Promise<void>
  /** Goes back for another address; without it there is no other. */
  onOther?: () => void
  /** What it means here that the address is taken. */
  taken?: string
}

export function CodeForm({ email, children, submit, submitting, onCode, onResend, onOther, taken }: CodeFormProps) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'sending' | 'checking' | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const digits = code.replace(/\D/g, '')

  const resend = async () => {
    if (busy) return
    setBusy('sending')
    setProblem(null)
    try {
      await onResend()
      setCode('')
      field.current?.focus()
    } catch (err) {
      setProblem(wordsFor(err, taken))
    } finally {
      setBusy(null)
    }
  }

  const answer = async (typed: string) => {
    if (busy) return
    setBusy('checking')
    setProblem(null)
    try {
      await onCode(typed)
      // The button stays busy until the parent has moved on.
    } catch (err) {
      const why = wordsFor(err, taken)
      setProblem(why)
      setBusy(null)
      // Typing replaces a wrong code; a tap still corrects one digit of it.
      if (!why.next) field.current?.select()
    }
  }

  const type = (value: string) => {
    setCode(value)
    const typed = value.replace(/\D/g, '')
    // The eighth digit sends it, typed or filled in by the phone.
    if (typed.length === 8 && typed !== digits) void answer(typed)
  }

  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void answer(digits) }} className="flex flex-col gap-3" noValidate>
      {children}
      <p className="text-sm text-ink leading-[1.4]" role="status">
        We sent a code to <span className="font-semibold break-words">{email}</span>.
      </p>
      <Inp
        ref={field}
        label="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        value={code}
        onChange={e => type(e.target.value)}
        placeholder="1234 5678"
        disabled={problem?.next !== undefined}
        className="!text-[19px] font-bold tabular-nums tracking-[0.08em] placeholder:font-normal"
      />
      {problem && <Alert>{problem.text}</Alert>}
      {problem?.next === 'code' && (
        <SubmitBtn type="button" busy={busy === 'sending'} busyLabel="Sending…" onClick={resend}>Send a new code</SubmitBtn>
      )}
      {problem?.next === 'address' && onOther && (
        <SubmitBtn type="button" busy={false} busyLabel="" onClick={onOther}>Use a different address</SubmitBtn>
      )}
      {problem?.next === undefined && (
        <SubmitBtn busy={busy === 'checking'} busyLabel={submitting} disabled={digits.length !== 8}>{submit}</SubmitBtn>
      )}
      <p className="text-[11px] text-ink-3 leading-[1.4]">
        It works for 10 minutes, on this device only. If it does not come, look in spam.
      </p>
      <div className="flex justify-between">
        {onOther && problem?.next !== 'address' && (
          <Btn type="button" variant="ghost" onClick={onOther} disabled={busy !== null} className="!px-0">
            Use a different address
          </Btn>
        )}
        {problem?.next === undefined && (
          <Btn type="button" variant="ghost" onClick={resend} disabled={busy !== null} className="!px-0">
            Send a new code
          </Btn>
        )}
      </div>
    </form>
  )
}

export const Alert = ({ children }: { children: string }) =>
  <p className="text-xs text-ink leading-[1.4]" role="alert">{children}</p>

/** A form's one commit, with its own word while it waits. */
export function SubmitBtn({ busy, busyLabel, disabled, children, ...props }: {
  busy: boolean
  busyLabel: string
  disabled?: boolean
  type?: 'button'
  variant?: 'danger'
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
