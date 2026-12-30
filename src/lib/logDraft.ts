import type { SetStr } from '@tekio/core'
import type { FillFrom } from '@tekio/core/catalogue'

// The Weights log form as typed, kept on the device (RFC 0106). Each set is
// written to the log the moment it is ticked; what is typed but not yet ticked
// survives leaving the tab, a reload, or switching between the lifts of a
// superset. Per device, like the Planned card's fold: a blocked storage just
// starts an empty form.

/** One lift on the form. A lift filled from a plan keeps the plan's id, and
 *  its superset's, so saving ticks the plan and logs into the superset. */
export interface DraftLift {
  /** Stable while the lift is on the form, so a save removes exactly it. */
  id: string
  ex: string
  sets: SetStr[]
  revealed: number
  planId?: string
  supersetId?: string
  /** The logged entry the ticked sets went into; absent before the first tick. */
  entryId?: string
  /** Which rows of `sets` are in the log, by index. */
  saved?: boolean[]
  /** A new name's answer to "reps or time?" (RFC 0107), or a timed plan's.
   *  A name the app knows decides for itself. */
  timed?: boolean
  /** The past session its sets were filled from (RFC 0117); absent while they
   *  are the plan's, or were typed. */
  from?: FillFrom
}

export interface LogDraft {
  date: string
  lifts: DraftLift[]
  /** The lift the form is showing. */
  active: number
}

const KEY = 'tekio.weightsDraft'

export const emptyLift = (): DraftLift => ({ id: crypto.randomUUID(), ex: '', sets: [{ weight: '', reps: '' }], revealed: 1 })

/** Whether anything was typed into a lift: a name or any set value. */
export const liftTouched = (l: DraftLift): boolean =>
  l.ex.trim() !== '' || l.sets.some(s => s.weight !== '' || s.reps !== '')

/** "+ Exercise" on the switcher: an empty lift, outside any plan, joins the
 *  form and shows. One already waiting empty is shown instead of a second, and
 *  an untouched lift is dropped, as Log on a plan drops it. */
export function addLift(d: LogDraft): LogDraft {
  const empty = d.lifts.findIndex(l => !liftTouched(l) && !l.planId)
  if (empty >= 0 && d.lifts.length > 1) return { ...d, active: empty }
  const kept = d.lifts.filter(liftTouched)
  return { ...d, lifts: [...kept, emptyLift()], active: kept.length }
}

export function readDraft(fallbackDate: string): LogDraft {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = JSON.parse(raw) as LogDraft
      if (Array.isArray(d.lifts) && d.lifts.length > 0 && typeof d.date === 'string') {
        // A tick is shown before its write lands; one with no entry behind it
        // was never written, so it comes back unticked.
        const lifts = d.lifts.map(l => (l.entryId ? l : { ...l, saved: undefined }))
        return { ...d, lifts, active: Math.min(Math.max(0, d.active | 0), d.lifts.length - 1) }
      }
    }
  } catch { /* an unreadable draft starts an empty form */ }
  return { date: fallbackDate, lifts: [emptyLift()], active: 0 }
}

export function writeDraft(d: LogDraft): void {
  try {
    if (d.lifts.length === 1 && !liftTouched(d.lifts[0])) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(d))
  } catch { /* kept in memory only */ }
}
