import { create } from 'zustand'
import type { AdaptationsView } from '../types'
import type { ReadRows } from '../hooks/useReadRows'
import { loadAdaptationsView } from '../lib/db/views'
import { reportError } from '../lib/errorReport'

// Adaptations as the API prints it (RFC 0118 step 2), kept like Home's view
// (homeView.ts): the last answer shows at once when the tab opens again, and is
// asked for again only when the day or a row it reads has changed.
export interface AdaptationsViewStore {
  view: AdaptationsView | null
  date: string | null
  /** The rows the view was computed after. */
  from: ReadRows | null
  failed: boolean
}

export const useAdaptationsView = create<AdaptationsViewStore>(() => ({ view: null, date: null, from: null, failed: false }))

let asked = 0

/** Ask the API for the view; a later ask wins over an earlier one. */
export async function fetchAdaptationsView(date: string, from: ReadRows): Promise<void> {
  const n = ++asked
  try {
    const view = await loadAdaptationsView(date)
    if (n === asked) useAdaptationsView.setState({ view, date, from, failed: false })
  } catch (e) {
    reportError(e, 'promise')
    if (n === asked) useAdaptationsView.setState({ failed: true })
  }
}
