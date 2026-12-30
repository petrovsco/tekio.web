import { useMemo } from 'react'
import { resolveHrMax } from '@tekio/core'
import { usePrefs } from '../store/prefs'

/** What the cardio reads divide a typed average heart rate by (roadmap 060):
 *  the number the user set, else the age estimate. Profile's words about it
 *  come from the API. */
export function useHrMax(): number | null {
  const stored = usePrefs(s => (s.hrMaxSource != null ? s.hrMaxStored : null))
  const birthDate = usePrefs(s => s.birthDate)
  return useMemo(() => resolveHrMax(stored, birthDate), [stored, birthDate])
}
