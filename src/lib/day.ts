// The person's own calendar day, read on the device: a server cannot know it,
// so every view is asked for with it.

export const localDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Today's date (YYYY-MM-DD) on the device's own clock. Not `toISOString()`,
 *  which is the UTC date: east of Greenwich it still says yesterday for the
 *  first hours after midnight, and a log made then would land on the wrong day. */
export const today = (): string => localDay(new Date())

/** The hour a night ends for "last night": before it, someone still up is in
 *  the night that wakes today, so the last finished night woke yesterday. */
const NIGHT_ENDS_HOUR = 4

/** The wake date of "last night", on the device's clock: today from 04:00,
 *  yesterday before that, so a night owl at 01:00 is not told last night is
 *  missing when it has not happened yet. */
export const lastNightDate = (now: Date = new Date()): string => {
  const d = new Date(now)
  if (d.getHours() < NIGHT_ENDS_HOUR) d.setDate(d.getDate() - 1)
  return localDay(d)
}

const DAY_MS = 86400000

/** Whole days from `from` to `to` (both YYYY-MM-DD; positive when to > from).
 *  Both parse as UTC midnight, so the quotient is exact. */
export function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / DAY_MS)
}
