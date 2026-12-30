import { useMemo } from 'react'
import { useAppStore } from '../store/app'
import { usePrefs } from '../store/prefs'

/** What the API reads for Home and Adaptations, as the store holds it: a change
 *  to any of it is a reason to ask for their views again. */
export type ReadRows = ReturnType<typeof useReadRows>

export function useReadRows() {
  const weights = useAppStore(s => s.weights)
  const cardio = useAppStore(s => s.cardio)
  const sports = useAppStore(s => s.sports)
  const sleep = useAppStore(s => s.sleep)
  const donations = useAppStore(s => s.donations)
  const readinessInputs = useAppStore(s => s.readinessInputs)
  const muscleGroups = useAppStore(s => s.muscleGroups)
  const exerciseMuscles = useAppStore(s => s.exerciseMuscles)
  const exerciseAdaptations = useAppStore(s => s.exerciseAdaptations)
  const adaptationTargets = useAppStore(s => s.adaptationTargets)
  const readinessMethod = usePrefs(s => s.readinessMethod)
  const hrMaxStored = usePrefs(s => s.hrMaxStored)
  const birthDate = usePrefs(s => s.birthDate)
  return useMemo(() => ({
    weights, cardio, sports, sleep, donations, readinessInputs, muscleGroups, exerciseMuscles,
    exerciseAdaptations, adaptationTargets, hrMaxStored, birthDate, readinessMethod,
  }), [
    weights, cardio, sports, sleep, donations, readinessInputs, muscleGroups, exerciseMuscles,
    exerciseAdaptations, adaptationTargets, hrMaxStored, birthDate, readinessMethod,
  ])
}
