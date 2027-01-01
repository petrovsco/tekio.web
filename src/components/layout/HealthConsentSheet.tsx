import { useEffect, useState } from 'react'
import { giveHealthConsent, loadHealthConsent, withdrawHealthConsent } from '../../lib/db/consent'
import { KnownError, reportError } from '../../lib/errorReport'
import { setAgreed } from '../../lib/healthConsent'
import { fmtDate } from '../../lib/utils'
import { localDay } from '../../lib/day'
import { useAppStore } from '../../store/app'
import type { HealthConsent } from '../../types'
import { Btn } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { ReadFailed } from '../ui/ReadFailed'

/**
 * The yes to keeping health data (RFC 0120): the words, a box nobody ticked
 * beforehand, and later the way to take it back. It comes up over the entry
 * that needs it (`onAgreed` sends that entry on), or from Settings.
 */
export function HealthConsentSheet({ onAgreed, onClose }: { onAgreed?: () => void; onClose: () => void }) {
  const [consent, setConsent] = useState<HealthConsent | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [ticked, setTicked] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const bootstrap = useAppStore(s => s.bootstrap)
  const setToast = useAppStore(s => s.setToast)

  useEffect(() => {
    loadHealthConsent().then(
      now => {
        setConsent(now)
        // Agreed on another device since: the entry that waits can go on.
        if (now.given && onAgreed) { setAgreed(true); onAgreed() }
      },
      (e: unknown) => { reportError(e, 'promise'); setFailed(true) },
    )
    // Once an opening and once a retry; `onAgreed` is a new function each draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries])

  // Escape closes this sheet and not the form under it, which listens too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const run = async (change: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    try {
      await change()
    } catch (e) {
      reportError(e, 'write')
      setProblem(e instanceof KnownError ? e.message : 'That did not reach the server. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const agree = () => run(async () => {
    const given = await giveHealthConsent(consent!.version)
    setAgreed(true)
    setConsent(given)
    onAgreed?.()
  })

  const erase = () => run(async () => {
    await withdrawHealthConsent()
    setAgreed(false)
    onClose()
    setToast('Health data deleted.')
    // Every list and view is read again: most of them held some of it.
    await bootstrap()
  })

  const words = deleting ? consent?.withdraw : consent
  const footer = !consent ? undefined
    : deleting ? (
      <div className="flex gap-2">
        <Btn variant="secondary" onClick={() => setDeleting(false)} className="flex-1">Keep it</Btn>
        <Btn variant="danger" onClick={erase} disabled={busy} className="flex-1">{busy ? 'Deleting…' : 'Delete health data'}</Btn>
      </div>
    ) : consent.given ? (
      <Btn variant="danger" onClick={() => { setProblem(null); setDeleting(true) }} className="w-full">Take back my yes</Btn>
    ) : (
      <div className="flex gap-2">
        <Btn variant="secondary" onClick={onClose} className="flex-1">Not now</Btn>
        <Btn onClick={agree} disabled={!ticked || busy} className="flex-1">{busy ? 'Saving…' : 'Agree'}</Btn>
      </div>
    )

  return (
    <Modal open onClose={onClose} title={words?.title ?? 'Your health data'} footer={footer}>
      {failed && <ReadFailed what="The text about your health data" onRetry={() => { setFailed(false); setTries(n => n + 1) }} />}
      {/* Held while the words are on their way, so the sheet opens at its size. */}
      {!words && !failed && <div className="min-h-[13rem]" aria-busy="true" />}
      {words && (
        <div className="flex flex-col gap-3">
          {words.lines.map(line => <p key={line} className="text-[13px] text-ink leading-[1.45]">{line}</p>)}
          {!deleting && consent?.given && (
            <p className="text-xs text-ink-2 leading-[1.4]">You agreed on {fmtDate(localDay(new Date(consent.given.at)), { relative: false })}.</p>
          )}
          {!deleting && !consent?.given && (
            <label className="flex items-start gap-2.5 border border-line rounded-[3px] px-2.5 py-2.5 text-[13px] font-semibold text-ink leading-[1.4] cursor-pointer">
              <input type="checkbox" className="accent-ink mt-[3px] shrink-0" checked={ticked} onChange={e => setTicked(e.target.checked)} />
              {consent?.box}
            </label>
          )}
          {problem && <p role="alert" className="text-xs text-ink leading-[1.4]">{problem}</p>}
        </div>
      )}
    </Modal>
  )
}
