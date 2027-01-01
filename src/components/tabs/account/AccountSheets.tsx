import { useState, type FormEvent } from 'react'
import { changeEmail, confirmItIsMe, deleteAccount, sendChangeCode, sendConfirmCode } from '../../../lib/auth'
import { Refused } from '../../../lib/api'
import { LOOKS_LIKE_EMAIL, wordsFor } from '../../../lib/refusalWords'
import { sessionChanged } from '../../../lib/session'
import { Alert, CodeForm, SubmitBtn } from '../../ui/CodeForm'
import { Inp } from '../../ui/Input'
import { Modal } from '../../ui/Modal'
import { Btn } from '../../ui/Button'

// RFC 0119 — what changes the account. The API wants a proof from the last 10
// minutes that it is the person, and only it counts them: the change is asked
// for first, and "Is it you?" comes up when the API says so.

/** Runs one change. `proof` is there while "Is it you?" waits for its code; the
 *  right one runs the same change again. */
function useChange(change: () => Promise<void>) {
  const [proof, setProof] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  /** The change, or "Is it you?" in its place. Returns whether it asks. */
  const attempt = async (): Promise<boolean> => {
    try {
      await change()
      return false
    } catch (err) {
      if (!(err instanceof Refused) || err.code !== 'FRESH_SIGN_IN_NEEDED') throw err
      setProof(await sendConfirmCode())
      return true
    }
  }

  const run = async () => {
    setBusy(true)
    setProblem(null)
    try {
      await attempt()
    } catch (err) {
      setProblem(wordsFor(err, 'That is your address already.').text)
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (code: string) => {
    await confirmItIsMe(proof!, code)
    setProof(null)
    void run()
  }

  return { run, attempt, busy, problem, proof, confirm, resend: async () => setProof(await sendConfirmCode()) }
}

function IsItYou({ email, change }: { email: string; change: ReturnType<typeof useChange> }) {
  return (
    <CodeForm email={email} submit="It is me" submitting="Checking…" onCode={change.confirm} onResend={change.resend}>
      <h3 className="text-sm font-bold text-ink">Is it you?</h3>
    </CodeForm>
  )
}

export function ChangeEmail({ email, onClose, onChanged }: { email: string; onClose: () => void; onChanged: () => void }) {
  const [next, setNext] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const address = next.trim()
  const send = async () => setSent(await sendChangeCode(address))
  const change = useChange(send)

  return (
    <Modal open onClose={onClose} title="Change email">
      {sent ? (
        <CodeForm
          email={address}
          submit="Change email"
          submitting="Changing…"
          onCode={async code => { await changeEmail(sent, code); onChanged() }}
          // The 10 minutes may be over by now, and then it starts from the proof.
          onResend={async () => { if (await change.attempt()) setSent(null) }}
          onOther={() => setSent(null)}
          taken="Another account has that address, or had it in the last 7 days."
        />
      ) : change.proof ? (
        <IsItYou email={email} change={change} />
      ) : (
        <form
          onSubmit={(e: FormEvent) => { e.preventDefault(); if (!change.busy && LOOKS_LIKE_EMAIL.test(address)) void change.run() }}
          className="flex flex-col gap-3"
          noValidate
        >
          <p className="text-xs text-ink-2 leading-[1.4]">
            Everything you logged stays. Your sign-in codes go to the new address, and your other devices are signed out.
          </p>
          <Inp
            label="New email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            value={next}
            onChange={e => setNext(e.target.value)}
            placeholder="you@example.com"
          />
          {change.problem && <Alert>{change.problem}</Alert>}
          <SubmitBtn busy={change.busy} busyLabel="Sending…" disabled={!LOOKS_LIKE_EMAIL.test(address)}>Send code</SubmitBtn>
        </form>
      )}
    </Modal>
  )
}

export function DeleteAccount({ email, onClose }: { email: string; onClose: () => void }) {
  const [gone, setGone] = useState(false)
  const change = useChange(async () => { await deleteAccount(); setGone(true) })

  // Every tab starts again from a clean page, on the sign-in screen.
  if (gone) {
    return (
      <Modal open onClose={sessionChanged} title="Account deleted">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink leading-[1.4]" role="status">Your account and everything in it are deleted.</p>
          <Btn onClick={sessionChanged}>Close</Btn>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open onClose={onClose} title="Delete account">
      {change.proof ? (
        <IsItYou email={email} change={change} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink leading-[1.4]">
            This deletes your account and everything you logged, at once. It cannot be taken back.
          </p>
          <p className="text-xs text-ink-2 leading-[1.4]">Want to keep a copy? Export your data in Settings first.</p>
          {change.problem && <Alert>{change.problem}</Alert>}
          <SubmitBtn type="button" variant="danger" busy={change.busy} busyLabel="Deleting…" onClick={change.run}>
            Delete my account
          </SubmitBtn>
        </div>
      )}
    </Modal>
  )
}
