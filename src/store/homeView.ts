import { create } from 'zustand'
import type { HomeView } from '../types'
import type { ReadRows } from '../hooks/useReadRows'
import { loadHomeView } from '../lib/db/views'
import { reportError } from '../lib/errorReport'

// Home as the API prints it (RFC 0118 step 1). The answer is kept here, not in
// the tab, so going back to Home shows the last one at once, and it is asked
// for again only when what it was computed from has changed: the day, the
// night that counts as last night, any row Home reads, or the day's plan.
export interface HomeViewStore {
  view: HomeView | null
  /** `date|lastNight` the view answers. */
  key: string | null
  /** The rows the view was computed after; null for the one fetched at start,
   *  which the first Home render adopts as its own. */
  from: { rows: ReadRows; bodyweight: unknown; plan: string } | null
  failed: boolean
}

export const useHomeView = create<HomeViewStore>(() => ({ view: null, key: null, from: null, failed: false }))

export const keyOf = (date: string, lastNight: string) => `${date}|${lastNight}`

let asked = 0

/** Ask the API for the view; a later ask wins over an earlier one. */
export async function fetchHomeView(
  date: string, lastNight: string, from: HomeViewStore['from'],
): Promise<void> {
  const n = ++asked
  try {
    const view = await loadHomeView(date, lastNight)
    if (n === asked) useHomeView.setState({ view, key: keyOf(date, lastNight), from, failed: false })
  } catch (e) {
    reportError(e, 'promise')
    // The last view stays on the screen; with none, Home says it failed.
    if (n === asked) useHomeView.setState({ failed: true })
  }
}
