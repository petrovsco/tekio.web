import {
  MUSCLE_QUALITIES, classifyWeightSet, isTimedSet, resolveExerciseAdaptation,
  type MuscleQuality,
} from '@tekio/core'
import type { Adaptation, LiftSet, WeightEntry } from '../types'

// Which past session the log form fills a lift from (RFC 0117). The last one
// is the default; before the first set is ticked another can be picked: the
// latest that mostly trained one quality, the heaviest, or the one with the
// most volume.

export type FillFrom = 'last' | MuscleQuality | 'max_weight' | 'max_volume'

export interface FillOption {
  from: FillFrom
  label: string
  entry: WeightEntry
}

const QUALITY_LABEL: Record<MuscleQuality, string> = {
  strength: 'Strength', hypertrophy: 'Hypertrophy', muscular_endurance: 'Endurance', power: 'Power',
}

/** A tie goes to the narrower band. Hypertrophy's covers 5 to 30 reps, so it
 *  ties with strength on every set of 5; were a tie both, picking Hypertrophy
 *  after a 3 × 5 day would hand back the same 3 × 5. */
const TIE_ORDER: readonly MuscleQuality[] = ['power', 'strength', 'muscular_endurance', 'hypertrophy']

/** The one muscle-linked quality most of a session's sets trained, by the rep
 *  bands the Adaptations read uses; null when no set trained one. */
export function mainQuality(entry: WeightEntry, overrides?: Record<string, Adaptation>): MuscleQuality | null {
  const override = resolveExerciseAdaptation(entry.exercise, overrides)
  const hits = entry.sets.flatMap(s => classifyWeightSet(s, override))
  let best: MuscleQuality | null = null
  let most = 0
  for (const q of TIE_ORDER) {
    const n = hits.filter(h => h === q).length
    if (n > most) { best = q; most = n }
  }
  return best
}

const volume = (sets: LiftSet[]) => sets.reduce((a, s) => a + s.weight * s.reps, 0)
const heaviest = (sets: LiftSet[]) => Math.max(0, ...sets.map(s => s.weight))
/** The most reps done at the session's heaviest load: what parts two sessions
 *  with the same top weight. */
const repsAtTop = (sets: LiftSet[]) => {
  const top = heaviest(sets)
  return Math.max(0, ...sets.filter(s => s.weight === top).map(s => s.reps))
}
const longest = (sets: LiftSet[]) => Math.max(0, ...sets.map(s => s.seconds ?? 0))

/**
 * The sessions a lift can be filled from, the last one first. Only what the
 * log holds is offered: no strength session yet, no Strength. A hold (RFC
 * 0107) has no volume and its best is the longest; an exercise only ever done
 * at bodyweight has neither a heaviest nor a biggest session.
 */
export function fillOptions(
  weights: WeightEntry[], exercise: string, timed: boolean, overrides?: Record<string, Adaptation>,
): FillOption[] {
  const name = exercise.trim().toLowerCase()
  if (!name) return []
  const past = weights
    .filter(w => w.exercise.toLowerCase() === name && w.sets.length > 0 && w.sets.some(isTimedSet) === timed)
    .sort((a, b) => b.date.localeCompare(a.date))
  if (past.length === 0) return []

  const options: FillOption[] = [{ from: 'last', label: 'Last', entry: past[0] }]
  for (const q of MUSCLE_QUALITIES) {
    const entry = past.find(w => mainQuality(w, overrides) === q)
    if (entry) options.push({ from: q, label: QUALITY_LABEL[q], entry })
  }
  // `past` is newest first, so a tie keeps the newer session.
  const best = (better: (a: WeightEntry, b: WeightEntry) => boolean) => past.reduce((a, b) => (better(b, a) ? b : a))
  if (timed) {
    options.push({ from: 'max_weight', label: 'Longest', entry: best((a, b) => longest(a.sets) > longest(b.sets)) })
  } else if (past.some(w => heaviest(w.sets) > 0)) {
    options.push({
      from: 'max_weight',
      label: 'Max weight',
      entry: best((a, b) => heaviest(a.sets) > heaviest(b.sets)
        || (heaviest(a.sets) === heaviest(b.sets) && repsAtTop(a.sets) > repsAtTop(b.sets))),
    })
    options.push({ from: 'max_volume', label: 'Max volume', entry: best((a, b) => volume(a.sets) > volume(b.sets)) })
  }
  return options
}
