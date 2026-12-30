import { useCallback, useMemo } from 'react'
import type { MobilityView } from '@tekio/core'
import { loadMobilityView } from '../lib/db/views'
import { useAppStore } from '../store/app'
import { usePrefs } from '../store/prefs'
import { useKeptView } from './useKeptView'

/** Mobility as the API prints it, asked for again when a session or the week's
 *  first day changes. */
export function useMobilityView(date: string) {
  const mobility = useAppStore(s => s.mobility)
  const weekStartDay = usePrefs(s => s.weekStartDay)
  const from = useMemo(() => ({ mobility, weekStartDay }), [mobility, weekStartDay])
  return useKeptView<MobilityView>(`mobility|${date}`, from, useCallback(() => loadMobilityView(date), [date]))
}
