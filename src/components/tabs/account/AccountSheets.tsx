import { useState, type FormEvent } from 'react'
import { changeEmail, confirmItIsMe, deleteAccount, sendChangeCode, sendConfirmCode } from '../../../lib/auth'
import { Refused } from '../../../lib/api'
import { addPasskey, confirmWithPasskey, passkeysWork, removePasskey, renamePasskey } from '../../../lib/passkeys'
import { LOOKS_LIKE_EMAIL, wordsFor } from '../../../lib/refusalWords'
import { sessionChanged } from '../../../lib/session'
import { Alert, CodeForm, SubmitBtn } from '../../ui/CodeForm'
import { Inp } from '../../ui/Input'
import { Modal } from '../../ui/Modal'
import { Btn } from '../../ui/Button'

// RFC 0119 — what changes the account. The API wants a proof from the last 10
// minutes that it is the person, and only it counts them: the change is asked
// for first, and "Is it you?" comes up when the API says so.

/** Runs one change. `proof` is there while "Is it you?" waits, for a passkey or,
 *  once `code` is the question's id, for its code. The right answer runs the
 *  same change again. */
function useChange(change: () => Promise<void>, hasPasskey: boolean) {
  const [proof, setProof] = useState<{ code?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const askCode = async () => setProof({ code: await sendConfirmCode() })

  /** The change, or "Is it you?" in its place. Returns whether it asks. */
  const attempt = async (): Promise<boolean> => {
    try {
      await change()
      return false
    } catch (err) {
      if (!(err instanceof Refused) || err.code !== 'FRESH_SIGN_IN_NEEDED') throw err
      // Nobody who has a passkey gets an email they did not ask for.
      if (hasPasskey && passkeysWork()) setProof({})
      else await askCode()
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

  const proven = () => {
    setProof(null)
    void run()
  }
  const confirm = async (code: string) => {
    await confirmItIsMe(proof!.code!, code)
    proven()
  }

  return { run, attempt, busy, problem, proof, proven, confirm, askCode }
}

function IsItYou({ email, change }: { email: string; change: ReturnType<typeof useChange> }) {
  const [busy, setBusy] = useState<'passkey' | 'code' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const title = <h3 className="text-sm font-bold text-ink">Is it you?</h3>

  const answer = async (which: 'passkey' | 'code') => {
    setBusy(which)
    setProblem(null)
    try {
      if (which === 'code') await change.askCode()
      else if (await confirmWithPasskey()) return change.proven()
    } catch (err) {
      setProblem(wordsFor(err).text)
    }
    setBusy(null)
  }

  if (change.proof?.code) {
    return (
      <CodeForm email={email} submit="It is me" submitting="Checking…" onCode={change.confirm} onResend={change.askCode}>
        {title}
      </CodeForm>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {title}
      <p className="text-sm text-ink leading-[1.4]">Show it with your passkey, or with a code sent to your email.</p>
      {problem && <Alert>{problem}</Alert>}
      <SubmitBtn type="button" busy={busy === 'passkey'} busyLabel="Waiting for your passkey…" disabled={busy !== null} onClick={() => answer('passkey')}>
        Use a passkey
      </SubmitBtn>
      <Btn type="button" variant="secondary" disabled={busy !== null} onClick={() => answer('code')}>
        {busy === 'code' ? 'Sending…' : 'Email me a code'}
      </Btn>
    </div>
  )
}

/** What every one of these sheets is told. */
interface SheetProps {
  email: string
  /** Whether "Is it you?" can be answered with a passkey. */
  hasPasskey: boolean
  onClose: () => void
}

export function ChangeEmail({ email, hasPasskey, onClose, onChanged }: SheetProps & { onChanged: () => void }) {
  const [next, setNext] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const address = next.trim()
  const send = async () => setSent(await sendChangeCode(address))
  const change = useChange(send, hasPasskey)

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

export function DeleteAccount({ email, hasPasskey, onClose }: SheetProps) {
  const [gone, setGone] = useState(false)
  const change = useChange(async () => { await deleteAccount(); setGone(true) }, hasPasskey)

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

export function AddPasskey({ email, hasPasskey, onClose, onAdded }: SheetProps & { onAdded: () => void }) {
  const change = useChange(async () => { if (await addPasskey()) onAdded() }, hasPasskey)
  return (
    <Modal open onClose={onClose} title="Add a passkey">
      {change.proof ? (
        <IsItYou email={email} change={change} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink leading-[1.4]">Your finger, face or screen lock signs you in, in place of a code.</p>
          <p className="text-xs text-ink-2 leading-[1.4]">
            Add one only on a device that is yours: whoever can unlock it can sign in. Codes go on working.
          </p>
          {change.problem && <Alert>{change.problem}</Alert>}
          <SubmitBtn type="button" busy={change.busy} busyLabel="Adding…" onClick={change.run}>Add a passkey</SubmitBtn>
        </div>
      )}
    </Modal>
  )
}

interface OnePasskey { id: string; name: string }

export function RemovePasskey({ email, passkey, onClose, onRemoved }: Omit<SheetProps, 'hasPasskey'> & { passkey: OnePasskey; onRemoved: () => void }) {
  const change = useChange(async () => { await removePasskey(passkey.id); onRemoved() }, true)
  return (
    <Modal open onClose={onClose} title="Remove passkey">
      {change.proof ? (
        <IsItYou email={email} change={change} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink leading-[1.4]">
            <span className="font-semibold break-words">{passkey.name}</span> will not sign you in any more.
          </p>
          <p className="text-xs text-ink-2 leading-[1.4]">
            Your phone or browser may go on showing it until you delete it there too. Devices that are signed in stay signed in.
          </p>
          {change.problem && <Alert>{change.problem}</Alert>}
          <SubmitBtn type="button" variant="danger" busy={change.busy} busyLabel="Removing…" onClick={change.run}>Remove it</SubmitBtn>
        </div>
      )}
    </Modal>
  )
}

export function RenamePasskey({ passkey, onClose, onRenamed }: { passkey: OnePasskey; onClose: () => void; onRenamed: () => void }) {
  const [name, setName] = useState(passkey.name)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setProblem(null)
    try {
      await renamePasskey(passkey.id, name)
      onRenamed()
    } catch (err) {
      setProblem(wordsFor(err).text)
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Rename passkey">
      <form onSubmit={save} className="flex flex-col gap-3" noValidate>
        <Inp label="Name" autoFocus maxLength={60} value={name} onChange={e => setName(e.target.value)} />
        {problem && <Alert>{problem}</Alert>}
        <SubmitBtn busy={busy} busyLabel="Saving…" disabled={!name.trim()}>Save</SubmitBtn>
      </form>
    </Modal>
  )
}
