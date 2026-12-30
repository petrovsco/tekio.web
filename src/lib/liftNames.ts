import type { ExerciseAlias, LiftName, LiftsView } from '../types'

/** The match key for an exercise name: lowercased, letters and digits only, so
 *  "pushups", "push ups" and "Push-Ups" are one name. The API matches a written
 *  name the same way. */
export const normaliseExerciseName = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '')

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
    const key = normaliseExerciseName(spelling)
    if (!byKey.has(key)) byKey.set(key, lift)
  }
  for (const l of lifts) add(l.name, l)
  for (const l of lifts) for (const s of l.spellings) add(s, l)
  return {
    find: typed => byKey.get(normaliseExerciseName(typed)) ?? null,
    lifts,
    suggestions: lifts.filter(l => l.from !== 'spelling' && l.from !== 'named').map(l => l.name),
    aliases: lifts.flatMap(l => l.spellings.map(alias => ({ alias, canonicalName: l.name, isOwn: false }))),
    movements,
  }
}
