import type { WeekStartDay } from '../types'
import { today, daysBetween } from './day'

/** The distinct values of `xs`, sorted. The picker lists, the type chips and
 *  every autocomplete are derived this way — nine call sites wrote it inline. */
export function uniqSorted(xs: string[]): string[] {
  return [...new Set(xs)].sort()
}

/**
 * Groups `rows` by `key`, in first-seen key order; `value` maps each row into
 * its group (identity by default).
 */
export function groupBy<T, V = T>(
  rows: Iterable<T>,
  key: (row: T) => string,
  value?: (row: T) => V,
): Map<string, V[]> {
  const out = new Map<string, V[]>()
  for (const row of rows) {
    const v = (value ? value(row) : row) as V
    const arr = out.get(key(row))
    if (arr) arr.push(v)
    else out.set(key(row), [v])
  }
  return out
}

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

/** A wait in words, rounded up so that it is never too short: "40 seconds",
 *  "12 minutes", "3 hours". */
export function waitFor(seconds: number): string {
  const [n, unit] = seconds < 90 ? [seconds, 'second']
    : seconds < 90 * 60 ? [Math.ceil(seconds / 60), 'minute']
    : [Math.ceil(seconds / 3600), 'hour']
  return `${n} ${unit}${n === 1 ? '' : 's'}`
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

/**
 * Is this typed set a personal best for the exercise? `history` is what it has
 * to beat: the exercise's best sets, as the API lists them. Measured, never
 * estimated: a set is a best when none of them both matched its reps and
 * matched its load. Repeating a previous set is not a best; beating it at the same reps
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
