import { useCallback, useMemo } from 'react'
import type { CardioProgressView, CardioView } from '../types'
import { loadCardioProgress, loadCardioView } from '../lib/db/views'
import { useAppStore } from '../store/app'
import { usePrefs } from '../store/prefs'
import type { Lens } from '../components/tabs/cardio/lens'
import { useKeptView } from './useKeptView'

/** Cardio's history as the API prints it, asked for again when a session or
 *  the max heart rate its threshold label divides by changes. */
export function useCardioView(date: string) {
  const cardio = useAppStore(s => s.cardio)
  const sports = useAppStore(s => s.sports)
  const hrMaxStored = usePrefs(s => s.hrMaxStored)
  const birthDate = usePrefs(s => s.birthDate)
  const from = useMemo(() => ({ cardio, sports, hrMaxStored, birthDate }), [cardio, sports, hrMaxStored, birthDate])
  return useKeptView<CardioView>(`cardio|${date}`, from, useCallback(() => loadCardioView(date), [date]))
}

/** Cardio's chart for one lens and filter; `filter` null asks for nothing. */
export function useCardioProgress(lens: Lens, filter: string | null, date: string) {
  const cardio = useAppStore(s => s.cardio)
  const sports = useAppStore(s => s.sports)
  const sportTypes = useAppStore(s => s.sportTypes)
  const weekStartDay = usePrefs(s => s.weekStartDay)
  const from = useMemo(() => ({ cardio, sports, sportTypes, weekStartDay }), [cardio, sports, sportTypes, weekStartDay])
  const ask = useCallback(() => loadCardioProgress(lens, filter ?? 'All', date), [lens, filter, date])
  return useKeptView<CardioProgressView>(filter === null ? null : `progress|${lens}|${filter}|${date}`, from, ask)
}
