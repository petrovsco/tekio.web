import { useCallback, useMemo } from 'react'
import { isTimedSet, type FinishLift, type FinishView, type LiftSet, type OneRepMaxView, type WeightsView } from '@tekio/core'
import type { LiftsView, LiftView, MuscleLiftsView } from '@tekio/core/catalogue'
import {
  loadFinishView, loadLiftsView, loadLiftView, loadMuscleLifts, loadOneRepMax, loadWeightsView,
} from '../lib/db/views'
import { liftNames } from '../lib/liftNames'
import { useAppStore } from '../store/app'
import { useKeptView } from './useKeptView'

// Weights as the API prints it (RFC 0118), one hook per question the screen
// asks. Each is asked again only when a row it reads changes.

/** The log, newest first. */
export function useWeightsView(date: string) {
  const weights = useAppStore(s => s.weights)
  return useKeptView<WeightsView>(`weights|${date}`, weights, useCallback(() => loadWeightsView(date), [date]))
}

/** Every lift a picker offers. A tick changes the log but seldom its names, so
 *  only the names, and which of them are holds, ask again. */
export function useLiftNames(date: string) {
  const weights = useAppStore(s => s.weights)
  const plans = useAppStore(s => s.plans)
  const exerciseMuscles = useAppStore(s => s.exerciseMuscles)
  const exerciseAliases = useAppStore(s => s.exerciseAliases)
  // The log is newest first, and what a lift was last logged as decides.
  const names = useMemo(() => {
    const logged = new Map(weights.map(w => [w.exercise, w.sets.some(isTimedSet)] as const).reverse())
    return JSON.stringify([[...logged].sort(), plans.map(p => [p.exercise, p.targets.some(isTimedSet)])])
  }, [weights, plans])
  const from = useMemo(() => ({ names, exerciseMuscles, exerciseAliases }), [names, exerciseMuscles, exerciseAliases])
  const { view, failed, retry } = useKeptView<LiftsView>(`lifts|${date}`, from, useCallback(() => loadLiftsView(date), [date]))
  return { names: useMemo(() => view && liftNames(view), [view]), failed, retry }
}

/** One lift, for the log form or for the chart; `exercise` null asks for
 *  nothing. `entry` is the one the form is logging. */
export function useLiftView(use: 'form' | 'chart', exercise: string | null, date: string, entry?: string) {
  const weights = useAppStore(s => s.weights)
  const exerciseAdaptations = useAppStore(s => s.exerciseAdaptations)
  const name = exercise?.toLowerCase() ?? null
  const from = useMemo(
    () => [entry, exerciseAdaptations, ...weights.filter(w => w.exercise.toLowerCase() === name)],
    [entry, exerciseAdaptations, weights, name],
  )
  const ask = useCallback(() => loadLiftView(exercise ?? '', date, entry), [exercise, date, entry])
  return useKeptView<LiftView>(name === null ? null : `lift|${use}|${name}|${date}`, from, ask)
}

/** What can be logged for one muscle. */
export function useMuscleLifts(muscle: string, date: string) {
  const weights = useAppStore(s => s.weights)
  const exerciseMuscles = useAppStore(s => s.exerciseMuscles)
  const from = useMemo(() => ({ weights, exerciseMuscles }), [weights, exerciseMuscles])
  const ask = useCallback(() => loadMuscleLifts(muscle, date), [muscle, date])
  return useKeptView<MuscleLiftsView>(`muscle-lifts|${muscle}|${date}`, from, ask)
}

/** The one-rep max these sets support; null asks for nothing. */
export function useOneRepMax(sets: LiftSet[] | null) {
  const asked = sets && JSON.stringify(sets)
  const ask = useCallback(() => loadOneRepMax(JSON.parse(asked ?? '[]') as LiftSet[]), [asked])
  return useKeptView<{ oneRepMax: OneRepMaxView | null }>(asked && `one-rep-max|${asked}`, null, ask)
}

/** What finishing these lifts does to the body map; null asks for nothing.
 *  Each lift takes the place of its own entry in the log, so only the other
 *  entries count as what it reads. */
export function useFinishView(lifts: FinishLift[] | null, date: string) {
  const weights = useAppStore(s => s.weights)
  const exerciseMuscles = useAppStore(s => s.exerciseMuscles)
  const muscleGroups = useAppStore(s => s.muscleGroups)
  const asked = lifts && JSON.stringify(lifts)
  const from = useMemo(() => {
    const own = new Set((JSON.parse(asked ?? '[]') as FinishLift[]).map(l => l.id))
    return [exerciseMuscles, muscleGroups, ...weights.filter(w => !own.has(w.id))]
  }, [asked, weights, exerciseMuscles, muscleGroups])
  const ask = useCallback(() => loadFinishView(date, JSON.parse(asked ?? '[]') as FinishLift[]), [asked, date])
  return useKeptView<FinishView>(asked && `finish|${date}|${asked}`, from, ask)
}
