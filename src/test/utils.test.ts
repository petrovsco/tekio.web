import { describe, it, expect, vi } from 'vitest'
import { daysBetween, groupBy, today, lastNightDate } from '@tekio/core'
import {
  mergeById, oneRM, bestOneRM, isSetPR, weightsPickerNames, uniqSorted, fmtSets, fmtAgo,
  formatDurationMins, parseDurationMins, fmtDate, startOfWeek,
} from '../lib/utils'
import type { WeightEntry, ExerciseMuscleLink } from '../types'

// ---------------------------------------------------------------------------
// daysBetween / groupBy — the shared helpers (roadmap 048 A3/A10/A11)
// ---------------------------------------------------------------------------

describe('daysBetween', () => {
  it('counts whole days between date strings', () => {
    expect(daysBetween('2026-08-28', '2026-08-30')).toBe(2)
    expect(daysBetween('2026-08-30', '2026-08-30')).toBe(0)
  })

  it('is negative when `to` is before `from`', () => {
    expect(daysBetween('2026-08-30', '2026-08-28')).toBe(-2)
  })

  it('crosses a DST boundary without drifting', () => {
    // Europe/Sofia moves its clocks on 2026-10-25; both dates parse as UTC
    // midnight, so the count stays whole whatever the browser's timezone.
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  })
})

describe('groupBy', () => {
  const rows = [{ k: 'a', n: 1 }, { k: 'b', n: 2 }, { k: 'a', n: 3 }]

  it('keeps first-seen key order and within-group order', () => {
    const g = groupBy(rows, r => r.k)
    expect([...g.keys()]).toEqual(['a', 'b'])
    expect(g.get('a')).toEqual([{ k: 'a', n: 1 }, { k: 'a', n: 3 }])
  })

  it('maps each row into its group when given a value function', () => {
    expect(groupBy(rows, r => r.k, r => r.n).get('a')).toEqual([1, 3])
  })

  it('returns an empty map for no rows', () => {
    expect(groupBy([], (r: { k: string }) => r.k).size).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// 1RM estimation
// ---------------------------------------------------------------------------

describe('uniqSorted', () => {
  it('de-duplicates and sorts', () => {
    expect(uniqSorted(['Squat', 'Bench', 'Squat', 'Curl'])).toEqual(['Bench', 'Curl', 'Squat'])
  })

  it('is empty for an empty list, and never mutates its argument', () => {
    const xs = ['b', 'a']
    expect(uniqSorted([])).toEqual([])
    expect(uniqSorted(xs)).toEqual(['a', 'b'])
    expect(xs).toEqual(['b', 'a'])
  })
})

describe('fmtSets', () => {
  it('prints whole numbers plain and fractions to one decimal', () => {
    expect(fmtSets(0)).toBe('0')
    expect(fmtSets(12)).toBe('12')
    expect(fmtSets(1.5)).toBe('1.5')
    // A level-2 muscle link weighs 0.5, so thirds of a set never occur; round.
    expect(fmtSets(2.25)).toBe('2.3')
  })
})

describe('fmtAgo', () => {
  it('says never, today, or N d ago', () => {
    expect(fmtAgo(null)).toBe('never')
    expect(fmtAgo(0)).toBe('today')
    expect(fmtAgo(1)).toBe('1 d ago')
    expect(fmtAgo(116)).toBe('116 d ago')
  })
})

describe('oneRM', () => {
  it('reports a single rep as measured, not estimated', () => {
    expect(oneRM(100, 1)).toEqual({ kind: 'measured', kg: 100 })
  })

  it('estimates inside the window with Brzycki, rounded to the plate', () => {
    // Brzycki: 100 × 36/32 = 112.5 — already on a 2.5 kg boundary
    expect(oneRM(100, 5)).toEqual({ kind: 'estimated', kg: 112.5, fromReps: 5 })
    // Brzycki: 100 × 36/34 = 105.88 → 105
    expect(oneRM(100, 3)).toEqual({ kind: 'estimated', kg: 105, fromReps: 3 })
  })

  it('refuses to estimate above the grounded ceiling', () => {
    expect(oneRM(100, 6)).toBeNull()
    expect(oneRM(50, 40)).toBeNull()
  })

  it('is null for empty input', () => {
    expect(oneRM(0, 5)).toBeNull()
    expect(oneRM(100, 0)).toBeNull()
  })
})

describe('bestOneRM', () => {
  it('takes the best across sets and ignores out-of-window ones', () => {
    const sets = [{ weight: 80, reps: 8 }, { weight: 100, reps: 3 }, { weight: 60, reps: 12 }]
    expect(bestOneRM(sets)).toEqual({ kind: 'estimated', kg: 105, fromReps: 3 })
  })

  it('prefers a measured max over an equal estimate', () => {
    // 89 × 36/32 = 100.125 → 100, the same number the single rep proves outright
    expect(bestOneRM([{ weight: 89, reps: 5 }, { weight: 100, reps: 1 }]))
      .toEqual({ kind: 'measured', kg: 100 })
  })

  it('is null when no set supports one', () => {
    expect(bestOneRM([])).toBeNull()
    expect(bestOneRM([{ weight: 60, reps: 12 }])).toBeNull()
  })
})

describe('isSetPR', () => {
  const history = [{ weight: 100, reps: 5 }, { weight: 110, reps: 3 }]

  it('is a best when nothing logged matched the load at the reps', () => {
    expect(isSetPR({ weight: 105, reps: 5 }, history)).toBe(true)
    expect(isSetPR({ weight: 100, reps: 6 }, history)).toBe(true)
  })

  it('is not a best when a logged set already did as much', () => {
    expect(isSetPR({ weight: 100, reps: 5 }, history)).toBe(false)
    expect(isSetPR({ weight: 95, reps: 3 }, history)).toBe(false)
  })

  it('needs a real set', () => {
    expect(isSetPR({ weight: 0, reps: 5 }, history)).toBe(false)
    expect(isSetPR({ weight: 100, reps: 0 }, history)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEntry(id: string, date: string, exercise: string): WeightEntry {
  return { id, date, exercise, sets: [{ weight: 100, reps: 5 }] }
}

// ---------------------------------------------------------------------------
// mergeById
// ---------------------------------------------------------------------------

describe('mergeById', () => {
  it('returns existing entries when incoming is empty', () => {
    const a = makeEntry('1', '2025-01-01', 'Squat')
    expect(mergeById([a], [])).toEqual([a])
  })

  it('adds new incoming entries not in existing', () => {
    const a = makeEntry('1', '2025-01-01', 'Squat')
    const b = makeEntry('2', '2025-01-02', 'Bench')
    expect(mergeById([a], [b])).toHaveLength(2)
  })

  it('incoming entry overwrites existing entry with same id', () => {
    const original = makeEntry('1', '2025-01-01', 'Squat')
    const updated = { ...original, exercise: 'Deadlift' }
    const result = mergeById([original], [updated])
    expect(result).toHaveLength(1)
    expect(result[0].exercise).toBe('Deadlift')
  })

  it('preserves unique ids from both arrays without duplicates', () => {
    const a = makeEntry('1', '2025-01-01', 'Squat')
    const b = makeEntry('2', '2025-01-02', 'Bench')
    const c = makeEntry('3', '2025-01-03', 'Row')
    const result = mergeById([a, b], [b, c])
    expect(result).toHaveLength(3)
    expect(result.map(r => r.id).sort()).toEqual(['1', '2', '3'])
  })

  it('returns empty array when both inputs are empty', () => {
    expect(mergeById([], [])).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Weights picker — logged names plus the catalogue's stimulus exercises (043)
// ---------------------------------------------------------------------------

describe('weightsPickerNames', () => {
  const link = (exercise: string, contribution: ExerciseMuscleLink['contribution'], level: 1 | 2 = 1): ExerciseMuscleLink =>
    ({ exercise, group: 'Glutes', region: 'lower', level, contribution })
  const logged = [{ exercise: 'Rows' }, { exercise: 'Bench Press' }, { exercise: 'Rows' }] as WeightEntry[]

  it('offers everything logged plus every catalogue exercise with a stimulus link', () => {
    const links = [link('Kettlebell Swing', 'stimulus'), link('Kettlebell Swing', 'stimulus', 2), link('Bench Press', 'stimulus')]
    expect(weightsPickerNames(logged, links)).toEqual(['Bench Press', 'Kettlebell Swing', 'Rows'])
  })

  it('keeps recovery-only rows out, but a logged name stays in even without links', () => {
    const links = [link('Couch Stretch', 'recovery'), link('Sprint', 'stimulus')]
    expect(weightsPickerNames(logged, links)).toEqual(['Bench Press', 'Rows', 'Sprint'])
  })

  it('is empty when nothing is logged and nothing is mapped', () => {
    expect(weightsPickerNames([], [])).toEqual([])
  })
})

describe('formatDurationMins / parseDurationMins', () => {
  it('drops the hour under 60 minutes', () => {
    expect(formatDurationMins(42.5)).toBe('42:30')
    expect(formatDurationMins(0.25)).toBe('0:15')
  })
  it('shows H:MM:SS from an hour up', () => {
    expect(formatDurationMins(60)).toBe('1:00:00')
    expect(formatDurationMins(95 + 7 / 60)).toBe('1:35:07')
  })
  it('rounds to the second without ever printing :60', () => {
    expect(formatDurationMins(59.9999)).toBe('1:00:00')
    expect(formatDurationMins(4.9999)).toBe('5:00')
  })
  it('round-trips what it prints', () => {
    for (const mins of [0.5, 42.5, 60, 95 + 7 / 60, 150])
      expect(parseDurationMins(formatDurationMins(mins))).toBeCloseTo(mins, 5)
  })
  it('still reads plain minutes and MM:SS', () => {
    expect(parseDurationMins('45')).toBe(45)
    expect(parseDurationMins('12:30')).toBe(12.5)
  })
})


// ---------------------------------------------------------------------------
// fmtDate — day first, month as a word, whatever the browser's language
// ---------------------------------------------------------------------------
describe('fmtDate', () => {
  const thisYear = today().slice(0, 4)
  it('prints the day, then the month as a word', () => {
    expect(fmtDate(`${thisYear}-09-08`, { relative: false })).toBe('8 Sept')
    expect(fmtDate(`${thisYear}-10-08`, { year: 'never', relative: false })).toBe('8 Oct')
  })
  it('adds the year only when it is not this one, unless told', () => {
    expect(fmtDate('2025-03-03')).toBe('3 Mar 2025')
    expect(fmtDate('2026-10-08', { year: 'short' })).toBe("8 Oct '26")
    expect(fmtDate('2025-03-03', { year: 'never' })).toBe('3 Mar')
  })
  it('names the weekday of the calendar day, in any time zone', () => {
    expect(fmtDate('2026-01-01', { weekday: true, year: 'never' })).toBe('Thu 1 Jan')
  })
  it('formats a month bucket', () => {
    expect(fmtDate('2026-10', { year: 'short' })).toBe("Oct '26")
  })
  it('passes anything that is not a date through unchanged', () => {
    expect(fmtDate('')).toBe('')
  })
  it('names today, yesterday and tomorrow, lowercased mid-sentence', () => {
    const t = today()
    const shift = (n: number) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + n)).toISOString().slice(0, 10)
    expect(fmtDate(t)).toBe('Today')
    expect(fmtDate(shift(-1), { weekday: true })).toBe('Yesterday')
    expect(fmtDate(shift(1), { midSentence: true })).toBe('tomorrow')
    expect(fmtDate(shift(2))).not.toMatch(/day$/i)
    expect(fmtDate(t, { relative: false })).toMatch(/^\d+ [A-Z][a-z]+$/)
  })
})

// ---------------------------------------------------------------------------
// today / startOfWeek — the device's calendar day, not UTC's
// ---------------------------------------------------------------------------
describe('today', () => {
  const inZone = (tz: string, fn: () => void) => {
    const was = process.env.TZ
    process.env.TZ = tz
    try { fn() } finally { process.env.TZ = was }
  }
  it('is the local date just after midnight east of Greenwich', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-10-09T22:30:00Z')) // 01:30 on the 10th in Sofia
    try {
      inZone('Europe/Sofia', () => expect(today()).toBe('2026-10-10'))
      inZone('America/Los_Angeles', () => expect(today()).toBe('2026-10-09'))
    } finally {
      vi.useRealTimers()
    }
  })
  it('starts the week on the right day west of Greenwich', () => {
    inZone('America/Los_Angeles', () => {
      expect(startOfWeek('2026-10-07', 'monday')).toBe('2026-10-05')
      expect(startOfWeek('2026-10-05', 'monday')).toBe('2026-10-05')
      expect(startOfWeek('2026-10-07', 'sunday')).toBe('2026-10-04')
    })
  })
})

describe('lastNightDate', () => {
  it('turns over at 04:00 on the device clock, not at midnight', () => {
    expect(lastNightDate(new Date(2026, 9, 16, 1, 30))).toBe('2026-10-15')
    expect(lastNightDate(new Date(2026, 9, 16, 3, 59))).toBe('2026-10-15')
    expect(lastNightDate(new Date(2026, 9, 16, 4, 0))).toBe('2026-10-16')
    expect(lastNightDate(new Date(2026, 10, 1, 2, 0))).toBe('2026-10-31')
  })
})
