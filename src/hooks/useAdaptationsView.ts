import { useEffect } from 'react'
import type { AdaptationsView } from '@tekio/core'
import { useAppStore } from '../store/app'
import { useAdaptationsView, fetchAdaptationsView } from '../store/adaptationsView'
import { useReadRows } from './useReadRows'

/** The Adaptations view for this day, asked for again after any change to its rows. */
export function useAdaptationsViewFor(date: string): { view: AdaptationsView | null; failed: boolean; retry: () => void } {
  const rows = useReadRows()
  const loading = useAppStore(s => s.loading)
  const { view, failed } = useAdaptationsView()

  useEffect(() => {
    if (loading) return
    const state = useAdaptationsView.getState()
    if (state.date === date && state.from === rows) return
    void fetchAdaptationsView(date, rows)
  }, [loading, date, rows])

  return { view, failed: failed && !view, retry: () => void fetchAdaptationsView(date, rows) }
}
