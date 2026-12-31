import { useEffect, useState } from 'react'
import { undo } from '../../lib/auth'
import { wordsFor } from '../../lib/refusalWords'
import { PlainPage } from '../layout/PlainPage'
import { Alert, SubmitBtn } from '../ui/CodeForm'

// RFC 0119 — "It was not me", where the emails about a new device, a changed
// address and a passkey lead. The key is after the #, so no server sees it, and it does
// nothing until the button is pressed: mail scanners open links too.

export function UndoPage() {
  const [key] = useState(() => window.location.hash.slice(1))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)

  // Off the address bar and out of the history, where the next person at this
  // browser could find it.
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname)
    // Another email's link in the same tab changes only what is after the #.
    const again = () => window.location.reload()
    window.addEventListener('hashchange', again)
    return () => window.removeEventListener('hashchange', again)
  }, [])

  const press = async () => {
    setBusy(true)
    setProblem(null)
    try {
      setEmail(await undo(key))
    } catch (err) {
      setProblem(wordsFor(err).text)
    } finally {
      setBusy(false)
    }
  }

  if (email) {
    return (
      <PlainPage under="Taken back.">
        <p className="text-sm text-ink leading-[1.4]" role="status">
          Your account is at <span className="font-semibold break-words">{email}</span>, and every device is signed out.
        </p>
        <p className="text-xs text-ink-2 leading-[1.4]">
          Whoever it was could read a code we sent to your email, or use a device you were signed in on. Change the
          password of your mailbox before you sign in again. A passkey that was removed stays removed; you can add a new
          one in My account.
        </p>
        <a href="/" className="text-xs font-semibold text-ink underline">Sign in</a>
      </PlainPage>
    )
  }

  return (
    <PlainPage under="Something you did not do?">
      {key ? (
        <>
          <p className="text-sm text-ink leading-[1.4]">
            This signs every device out, and takes back what the email was about, with every change to the account after it.
            Passkeys added in the week before it are removed too.
          </p>
          {problem && <Alert>{problem}</Alert>}
          <SubmitBtn type="button" busy={busy} busyLabel="Taking it back…" onClick={press}>It was not me</SubmitBtn>
          <p className="text-[11px] text-ink-3 leading-[1.4]">If it was you, close this page. Nothing changes.</p>
        </>
      ) : (
        <p className="text-sm text-ink leading-[1.4]">Open the link from the email again.</p>
      )}
    </PlainPage>
  )
}
