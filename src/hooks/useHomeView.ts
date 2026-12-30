import { useEffect } from 'react'
import type { HomeView } from '@tekio/core'
import { useAppStore } from '../store/app'
import { useHomeView, fetchHomeView, keyOf } from '../store/homeView'
import { useReadRows } from './useReadRows'

/** The view for this day, asked for again after any change to its inputs. */
export function useHomeViewFor(date: string, lastNight: string): { view: HomeView | null; failed: boolean; retry: () => void } {
  const rows = useReadRows()
  const bodyweight = useAppStore(s => s.bodyweight)
  // The start's own ask is in flight beside the rows; Home waits for it.
  const loading = useAppStore(s => s.loading)
  const { view, failed } = useHomeView()
  const k = keyOf(date, lastNight)

  useEffect(() => {
    if (loading) return
    const state = useHomeView.getState()
    if (state.key === k && state.from === null && state.view) {
      useHomeView.setState({ from: { rows, bodyweight } })
      return
    }
    if (state.key === k && state.from?.rows === rows && state.from.bodyweight === bodyweight) return
    void fetchHomeView(date, lastNight, { rows, bodyweight })
  }, [loading, k, date, lastNight, rows, bodyweight])

  return {
    view,
    failed: failed && !view,
    // With no rows either, the whole start is asked for again: the view alone
    // would leave every other screen empty, as if nothing had been logged.
    retry: () => void (useAppStore.getState().started
      ? fetchHomeView(date, lastNight, { rows, bodyweight })
      : useAppStore.getState().bootstrap()),
  }
}
