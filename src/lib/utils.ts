import type { WeightEntry, MobilityEntry, ExerciseMuscleLink } from '../types'
import { today, daysBetween, type WeekStartDay } from '@tekio/core'

/** The distinct values of `xs`, sorted. The picker lists, the type chips and
 *  every autocomplete are derived this way — nine call sites wrote it inline. */
export function uniqSorted(xs: string[]): string[] {
  return [...new Set(xs)].sort()
}

// `fmtSets` and `fmtAgo` live in @tekio/core (words.ts), beside the sentences
// they appear in, so every client prints a count the same way.
export { fmtSets, fmtAgo } from '@tekio/core'

// ─── Dates on screen ─────────────────────────────────────────────────────────
// Dates are stored as YYYY-MM-DD and printed only through `fmtDate`, in one
// fixed shape whatever the browser's language: day first, month as a word —
// "8 Sept", "Wed 8 Oct", "3 Mar 2025". A numeric 08/10 reads as August to half
// the world and October to the other half; a word cannot be misread.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** How a date carries its year: `auto` only when it is not this year
 *  (3 Mar 2025), `short` always and abbreviated (8 Oct '26), `never` — for a
 *  chart axis inside one year. */
export type DateYear = 'auto' | 'short' | 'never'

const RELATIVE: Record<number, string> = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' }

/** A stored date (YYYY-MM-DD, or YYYY-MM for a month bucket) as the app prints
 *  it: "8 Oct", "Wed 8 Oct", "Oct '26" — and "Today", "Yesterday" or
 *  "Tomorrow" when it is one of those, unless `relative` is off (a chart axis,
 *  where a word among dates breaks the run). `midSentence` lowercases the word
 *  for a date inside a sentence: "prefilled from yesterday". */
export function fmtDate(
  date: string,
  { weekday = false, year = 'auto', relative = true, midSentence = false }:
    { weekday?: boolean; year?: DateYear; relative?: boolean; midSentence?: boolean } = {},
): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m) return date
  if (relative && d) {
    const word = RELATIVE[daysBetween(today(), date)]
    if (word) return midSentence ? word.toLowerCase() : word
  }
  const yearPart = year === 'short' ? ` '${String(y).slice(2)}`
    : year === 'auto' && String(y) !== today().slice(0, 4) ? ` ${y}`
    : ''
  if (!d) return `${MONTHS[m - 1]}${yearPart}`
  // A calendar day, so the weekday comes from UTC: `new Date('2026-10-08')`
  // is UTC midnight, and local time would call it the 7th west of Greenwich.
  const day = weekday ? `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ` : ''
  return `${day}${d} ${MONTHS[m - 1]}${yearPart}`
}

/** Returns the date (YYYY-MM-DD) of the start of the week containing `s`. */
export const startOfWeek = (s: string, weekStart: WeekStartDay = 'monday'): string => {
  // Day arithmetic in UTC throughout: `new Date(s)` is UTC midnight, and a
  // local getDay() would read the day before west of Greenwich.
  const d = new Date(`${s}T00:00:00Z`)
  const day = d.getUTCDay() // 0 = Sunday … 6 = Saturday
  const offset = weekStart === 'monday' ? (day + 6) % 7 : day
  d.setUTCDate(d.getUTCDate() - offset)
  return d.toISOString().slice(0, 10)
}

/** YYYY-MM-DD `n` days after `s` (negative = before), in UTC like the rest. */
export const addDays = (s: string, n: number): string => {
  const d = new Date(`${s}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const m = new Map(existing.map((e) => [e.id, e]))
  incoming.forEach((e) => m.set(e.id, e))
  return [...m.values()]
}

// ── One-rep-max estimation ────────────────────────────────────────────────────

/**
 * The highest rep count an estimate is offered from. Deliberately conservative:
 * the published windows are 4–6 (Dohoney 2002), 4–10 (Roberts 2025) and "under
 * 10" (Mayhew 2008, LeSuer 1997), so nothing in the literature objects to 5 and
 * nothing puts the honest ceiling below it. Set on 2026-09-09 under a standing
 * rule that the window may be narrowed by evidence, never widened.
 * Below this, a 1-rep set is a *measured* max and is never estimated.
 * See tekio.rfcs/rfcs/done/0067-ground-1rm-estimator.md#grounding
 */
const ONE_RM_REP_MAX = 5

/**
 * Brzycki M, JOPERD 1993;64(1):88–90 — a strength coach's article rather than a
 * validation study, but independently validated since (LeSuer 1997, Reynolds
 * 2006, Mayhew 2008), with a small bias that varies by exercise. Chosen over
 * Epley on 2026-09-09 because it is the conservative of the two inside the
 * window: below 10 reps it never claims a higher max, and at exactly 10 the two
 * are algebraically identical. Averaging them — which Tekiō did until then — is
 * an estimator nobody has published or tested.
 * Valid only for a set taken to failure; the caller enforces that.
 * See tekio.rfcs/rfcs/done/0067-ground-1rm-estimator.md#grounding
 */
function brzycki1RM(weight: number, reps: number): number {
  return (weight * 36) / (37 - reps)
}

/**
 * Plates come in 2.5 kg pairs, and a *tested* 1RM moves ~3 % from day to day in
 * a trained lifter (Grgic 2020) — larger than the gap between rep-max formulas.
 * An estimate printed to the kilogram would claim a precision the measurement
 * itself does not have. See tekio.rfcs/rfcs/done/0067-ground-1rm-estimator.md#grounding
 */
const toPlate = (kg: number): number => Math.round(kg / 2.5) * 2.5

/** A one-rep max the app is willing to state, and how it knows it. */
export type OneRM =
  | { kind: 'measured'; kg: number }
  | { kind: 'estimated'; kg: number; fromReps: number }

/**
 * The 1RM a single set supports, or `null` when it supports none. A single rep
 * is the max itself and is reported as measured; 2 to `ONE_RM_REP_MAX` reps are
 * estimated; anything heavier on reps returns nothing rather than a number the
 * formula cannot stand behind.
 */
export function oneRM(weight: number, reps: number): OneRM | null {
  if (!(weight > 0) || !(reps >= 1)) return null
  if (reps === 1) return { kind: 'measured', kg: weight }
  if (reps > ONE_RM_REP_MAX) return null
  return { kind: 'estimated', kg: toPlate(brzycki1RM(weight, reps)), fromReps: reps }
}

/**
 * The best 1RM a group of sets supports. Ties go to the measured one: a set
 * actually lifted for a single rep outranks an estimate of the same size.
 */
export function bestOneRM(sets: { weight: number; reps: number; seconds?: number }[]): OneRM | null {
  let best: OneRM | null = null
  for (const s of sets) {
    // A hold's one rep is not a single to failure (RFC 0107).
    if (s.seconds != null) continue
    const c = oneRM(s.weight, s.reps)
    if (!c) continue
    if (!best || c.kg > best.kg || (c.kg === best.kg && c.kind === 'measured')) best = c
  }
  return best
}

/**
 * Is this set a personal best for the exercise? Measured, never estimated: a
 * set is a best when nothing already logged both matched its reps and matched
 * its load. Repeating a previous set is not a best; beating it at the same reps
 * is, and so is holding the load for more reps. A hold (RFC 0107) is held
 * against holds only, by its seconds at its load, and a bodyweight hold counts:
 * its best is the longest one.
 */
type PRSet = { weight: number; reps: number; seconds?: number }
export function isSetPR(set: PRSet, history: PRSet[]): boolean {
  if (set.seconds != null) {
    if (!(set.seconds >= 1) || !(set.weight >= 0)) return false
    return !history.some(h => h.seconds != null && h.seconds >= set.seconds! && h.weight >= set.weight)
  }
  if (!(set.weight > 0) || !(set.reps >= 1)) return false
  return !history.some(h => h.seconds == null && h.reps >= set.reps && h.weight >= set.weight)
}

// ── Cardio duration helpers ───────────────────────────────────────────────────

/** Parses "H:MM:SS", "MM:SS" or plain minutes string → decimal minutes */
export function parseDurationMins(raw: string): number {
  const s = raw.trim()
  if (s.includes(':')) {
    const parts = s.split(':').map(p => parseInt(p, 10) || 0)
    const [h, m, sec] = parts.length >= 3 ? parts : [0, parts[0], parts[1]]
    return h * 60 + m + Math.min(sec, 59) / 60
  }
  return parseFloat(s) || 0
}

/** Formats decimal minutes → "H:MM:SS", or "M:SS" under an hour. Rounds to
 *  the whole second first, so 59.999 min reads 1:00:00, never 59:60. */
export function formatDurationMins(mins: number): string {
  const total = Math.round(mins * 60)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** The pace beside a form's fields as they are typed: "M:SS/km", or empty
 *  until both are there. Rounds to the whole second first, as the API does. */
export function calcPace(mins: number, distKm: number): string {
  if (!distKm || !mins) return ''
  const total = Math.round((mins / distKm) * 60)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}/km`
}

export const WEEKLY_STRETCH_TARGET_MIN = 5

/** Sums mobility minutes per muscle group within [weekStartDate, date]. */
export function weeklyMuscleVolume(
  mobility: MobilityEntry[],
  weekStartDate: string,
  date: string = today(),
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of mobility) {
    if (m.date < weekStartDate || m.date > date) continue
    for (const e of m.exercises) {
      for (const g of e.muscleGroups ?? []) {
        out[g] = (out[g] ?? 0) + e.duration
      }
    }
  }
  return out
}

// ── Muscle stimulus accounting ────────────────────────────────────────────────

// ── Weights picker ─────────────────────────────────────────────────────────────

/**
 * Names the Weights exercise picker offers: every exercise logged before, plus
 * every catalogue exercise that trains a muscle (has a stimulus link). Recovery-
 * only rows (stretches, foam rolling) and unmapped habit-era rows stay out, so a
 * scout-named lift is selectable before its first set without the picker filling
 * up with "Sauna". See tekio.rfcs/rfcs/done/0043-scout-named-exercises-catalogue.md.
 */
export function weightsPickerNames(weights: WeightEntry[], links: ExerciseMuscleLink[]): string[] {
  const names = new Set(weights.map(w => w.exercise))
  for (const l of links) if (l.contribution === 'stimulus') names.add(l.exercise)
  return [...names].sort()
}
