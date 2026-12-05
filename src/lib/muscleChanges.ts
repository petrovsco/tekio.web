import { MUSCLE_QUALITIES, type MuscleQuality, type MuscleState } from '@tekio/core'

export interface MuscleChange {
  name: string
  before: number
  after: number
}

/** The muscles a finish moves, most moved first: weighted sets in the muscle
 *  window before the entry and with it, the same count Home's map shades. */
export function muscleChanges(before: MuscleState[], after: MuscleState[]): MuscleChange[] {
  const was = new Map(before.map(m => [m.name, m.sets]))
  return after
    .map(m => ({ name: m.name, before: was.get(m.name) ?? 0, after: m.sets }))
    .filter(c => c.after - c.before > 1e-9)
    .sort((a, b) => (b.after - b.before) - (a.after - a.before) || a.name.localeCompare(b.name))
}

export interface QualityMix {
  /** The muscle-linked qualities with the most sets, ties together, in
   *  MUSCLE_QUALITIES order; empty when no set trains one. */
  top: MuscleQuality[]
  /** Sets in the top quality. */
  sets: number
  /** Every set counted, whatever it trains. */
  of: number
}

/** Which muscle-linked quality the sets mostly trained (RFC 0115): the rep
 *  band of each set, as the Adaptations read classifies it (`muscleStimulus`
 *  plain set counts, a set counting for each quality its band covers). */
export function qualityMix(setsByQuality: Record<MuscleQuality, number>, of: number): QualityMix {
  const sets = Math.max(0, ...MUSCLE_QUALITIES.map(q => setsByQuality[q]))
  return { top: sets > 0 ? MUSCLE_QUALITIES.filter(q => setsByQuality[q] === sets) : [], sets, of }
}
