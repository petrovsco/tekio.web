import { useCallback, useMemo } from 'react'
import type { ProfileView } from '@tekio/core'
import { loadProfileView } from '../lib/db/views'
import { useAppStore } from '../store/app'
import { usePrefs } from '../store/prefs'
import { useKeptView } from './useKeptView'

/** Profile as the API prints it, asked for again when a setting on it or a
 *  reading behind it changes. */
export function useProfileView(date: string) {
  const cardio = useAppStore(s => s.cardio)
  const sports = useAppStore(s => s.sports)
  const sleep = useAppStore(s => s.sleep)
  const inputs = useAppStore(s => s.readinessInputs)
  const { hrMaxStored, hrMaxSource, birthDate, readinessMethod } = usePrefs()
  const from = useMemo(
    () => ({ cardio, sports, sleep, inputs, hrMaxStored, hrMaxSource, birthDate, readinessMethod }),
    [cardio, sports, sleep, inputs, hrMaxStored, hrMaxSource, birthDate, readinessMethod],
  )
  return useKeptView<ProfileView>(`profile|${date}`, from, useCallback(() => loadProfileView(date), [date]))
}
