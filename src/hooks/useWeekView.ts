import { useCallback, useMemo } from 'react'
import type { WeekView } from '@tekio/core/catalogue'
import { loadWeekView } from '../lib/db/views'
import { useAppStore } from '../store/app'
import { useKeptView } from './useKeptView'

/** What the week's planned lifts would leave short, as the API prints it;
 *  `start` null asks for nothing. */
export function useWeekView(start: string | null, date: string) {
  const plans = useAppStore(s => s.plans)
  const weights = useAppStore(s => s.weights)
  const exerciseMuscles = useAppStore(s => s.exerciseMuscles)
  const from = useMemo(() => ({ plans, weights, exerciseMuscles }), [plans, weights, exerciseMuscles])
  const ask = useCallback(() => loadWeekView(start ?? date, date), [start, date])
  return useKeptView<WeekView>(start === null ? null : `week|${start}|${date}`, from, ask)
}
