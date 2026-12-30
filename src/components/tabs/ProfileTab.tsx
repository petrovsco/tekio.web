import { useState } from 'react'
import { usePrefs } from '../../store/prefs'
import { Card, SecTitle } from '../ui/Card'
import { Inp } from '../ui/Input'
import { Btn } from '../ui/Button'
import { ReadFailed } from '../ui/ReadFailed'
import { useProfileView } from '../../hooks/useProfileView'
import { today } from '../../lib/day'
import { ReadinessMethodCard } from './profile/ReadinessMethodCard'

// Profile is who is using the app: the body the reads are computed for, and
// the devices that measure it. How the app behaves is Settings; the account
// (the address and Sign out) sits at the foot of the menu.

export function ProfileTab({ focus = null }: { focus?: string | null }) {
  // The profile HRmax (roadmap 060): the number the user set — typed here, or
  // the tracker peak accepted here — else the age estimate. The typed draft
  // commits on blur or Enter; a sync never writes the number itself. The API
  // says which of them it is (RFC 0118); the fields hold what was set.
  const { hrMaxStored, hrMaxSource, birthDate, setHrMaxStored, setBirthDate } = usePrefs()
  const { view, failed, retry } = useProfileView(today())
  const measured = hrMaxSource != null ? hrMaxStored : null
  const proposal = view?.hrMax.proposal
  const [hrDraft, setHrDraft] = useState<string | null>(null)
  const commitHrMax = () => {
    if (hrDraft === null) return
    const n = Number.parseInt(hrDraft, 10)
    setHrMaxStored(Number.isFinite(n) && n > 0 ? n : null, 'typed')
    setHrDraft(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <SecTitle>Max heart rate</SecTitle>
        {/* Three lines held until the answer comes, so the fields stay put. */}
        {!failed && <p className={`text-xs text-ink-2 mb-2.5 leading-[1.4] ${view ? '' : 'min-h-[4.2em]'}`}>{view?.hrMax.status}</p>}
        {failed && <ReadFailed what="Your max heart rate" onRetry={retry} className="mb-2.5" />}
        {/* The tracker's replicated peak is offered, never imposed: accepting
            it writes the stored number, and it is offered again whenever a
            higher one repeats (roadmap 060, forks B and C). */}
        {proposal && (
          <div className="flex items-center justify-between gap-3 border border-line rounded-[3px] px-2.5 py-2 mb-2.5">
            <span className="text-xs text-ink leading-[1.4]">
              {proposal.text}
            </span>
            <Btn small className="shrink-0" onClick={() => setHrMaxStored(proposal.value, 'tracker')}>
              Use {proposal.value}
            </Btn>
          </div>
        )}
        {/* items-end keeps the two inputs on one line even if a label wraps on
            a narrow phone; the short label means it does not. The status line
            above already says where a typed number comes from. */}
        <div className="grid grid-cols-2 gap-2.5 items-end">
          <Inp
            label="Birth date"
            type="date"
            value={birthDate ?? ''}
            onChange={e => { const v = e.target.value || null; if (v !== birthDate) setBirthDate(v) }}
          />
          <Inp
            label="Measured max (bpm)"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="—"
            value={hrDraft ?? (measured == null ? '' : String(measured))}
            onChange={e => setHrDraft(e.target.value)}
            onBlur={commitHrMax}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
          />
        </div>
      </Card>

      <ReadinessMethodCard focus={focus === 'readiness'} read={view?.readiness ?? null} failed={failed} onRetry={retry} />
    </div>
  )
}
