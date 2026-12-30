import { create } from 'zustand'
import type { ReadinessView } from '@tekio/core'
import { loadReadinessView } from '../lib/db/views'
import { reportError } from '../lib/errorReport'

// The readiness sheet as the API prints it (RFC 0118 step 3), kept like the
// other views: asked for while Home shows, so the sheet opens on it at once,
// and asked for again only when the day or something it reads has changed.

/** What the view is computed from, by reference: a change to any one asks again. */
export type ReadinessInputs = readonly unknown[]

export interface ReadinessViewStore {
  view: ReadinessView | null
  date: string | null
  from: ReadinessInputs | null
  failed: boolean
}

export const useReadinessView = create<ReadinessViewStore>(() => ({ view: null, date: null, from: null, failed: false }))

let asked = 0

/** Ask the API for the view; a later ask wins over an earlier one. */
export async function fetchReadinessView(date: string, from: ReadinessInputs): Promise<void> {
  const n = ++asked
  try {
    const view = await loadReadinessView(date)
    if (n === asked) useReadinessView.setState({ view, date, from, failed: false })
  } catch (e) {
    reportError(e, 'promise')
    if (n === asked) useReadinessView.setState({ failed: true })
  }
}

export const sameInputs = (a: ReadinessInputs | null, b: ReadinessInputs): boolean =>
  a !== null && a.length === b.length && a.every((x, i) => x === b[i])
