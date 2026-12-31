import { lazy, Suspense } from 'react'
import { useAppStore } from '../../store/app'
import { useConsentAsked } from '../../lib/healthConsent'
import { whileReloading } from '../../lib/staleChunk'

const HealthConsentSheet = lazy(() => import('./HealthConsentSheet').then(whileReloading).then(m => ({ default: m.HealthConsentSheet })))

/** The question about health data, over whatever was being saved (RFC 0120). */
export function ConsentAsked() {
  const asking = useConsentAsked(s => s.asking)
  const setToast = useAppStore(s => s.setToast)
  if (!asking) return null
  return (
    <Suspense fallback={null}>
      <HealthConsentSheet
        onAgreed={() => asking.answer(true)}
        onClose={() => { setToast(asking.why); asking.answer(false) }}
      />
    </Suspense>
  )
}
