import { useEffect, useMemo } from 'react'
import type { ReadinessView } from '@tekio/core'
import { useAppStore } from '../store/app'
import { usePrefs } from '../store/prefs'
import { useReadinessView, fetchReadinessView, sameInputs } from '../store/readinessView'

/** The readiness sheet's view for this day, asked for again after any change
 *  to the rows or the settings it reads. */
export function useReadinessViewFor(date: string): { view: ReadinessView | null; failed: boolean; retry: () => void } {
  const loading = useAppStore(s => s.loading)
  const sleep = useAppStore(s => s.sleep)
  const readinessInputs = useAppStore(s => s.readinessInputs)
  const sauna = useAppStore(s => s.sauna)
  const cold = useAppStore(s => s.cold)
  const readinessMethod = usePrefs(s => s.readinessMethod)
  const weekStartDay = usePrefs(s => s.weekStartDay)
  const from = useMemo(
    () => [sleep, readinessInputs, sauna, cold, readinessMethod, weekStartDay] as const,
    [sleep, readinessInputs, sauna, cold, readinessMethod, weekStartDay],
  )
  const { view, failed } = useReadinessView()

  useEffect(() => {
    if (loading) return
    const state = useReadinessView.getState()
    if (state.date === date && sameInputs(state.from, from)) return
    void fetchReadinessView(date, from)
  }, [loading, date, from])

  return { view, failed: failed && !view, retry: () => void fetchReadinessView(date, from) }
}
