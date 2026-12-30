import { normaliseExerciseName as key } from '@tekio/core'
import type { LiftName, LiftsView } from '@tekio/core/catalogue'
import type { ExerciseAlias } from '../types'

/** The API's lifts (RFC 0118), ready to match what is typed against. */
export interface LiftNames {
  /** The lift a typed name means, ignoring case and punctuation: by its name
   *  first, then by a spelling of it. Null for a name the API did not list. */
  find: (typed: string) => LiftName | null
  lifts: LiftName[]
  /** What a picker offers, in its order. */
  suggestions: string[]
  aliases: ExerciseAlias[]
  movements: LiftsView['movements']
}

export function liftNames({ lifts, movements }: LiftsView): LiftNames {
  const byKey = new Map<string, LiftName>()
  const add = (spelling: string, lift: LiftName) => {
    if (!byKey.has(key(spelling))) byKey.set(key(spelling), lift)
  }
  for (const l of lifts) add(l.name, l)
  for (const l of lifts) for (const s of l.spellings) add(s, l)
  return {
    find: typed => (key(typed) ? byKey.get(key(typed)) ?? null : null),
    lifts,
    suggestions: lifts.filter(l => l.from !== 'spelling' && l.from !== 'named').map(l => l.name),
    aliases: lifts.flatMap(l => l.spellings.map(alias => ({ alias, canonicalName: l.name, isOwn: false }))),
    movements,
  }
}
