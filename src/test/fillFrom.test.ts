import { describe, it, expect } from 'vitest'
import type { LiftSet, WeightEntry } from '../types'
import { fillOptions, mainQuality } from '../lib/fillFrom'

// Every number here is invented.
const sets = (...s: [number, number][]): LiftSet[] => s.map(([weight, reps]) => ({ weight, reps }))
const row = (id: string, date: string, s: LiftSet[], exercise = 'Row Machine'): WeightEntry => ({ id, date, exercise, sets: s })
const pick = (o: ReturnType<typeof fillOptions>) => Object.fromEntries(o.map(x => [x.from, x.entry.id]))

describe('mainQuality (RFC 0117)', () => {
  it('names the quality most sets trained', () => {
    expect(mainQuality(row('a', '2026-01-01', sets([80, 3], [80, 3], [60, 10])))).toBe('strength')
    expect(mainQuality(row('a', '2026-01-01', sets([60, 10], [60, 8])))).toBe('hypertrophy')
  })
  it('gives a tie to the narrower band: fives are strength, twenties endurance', () => {
    expect(mainQuality(row('a', '2026-01-01', sets([80, 5], [80, 5])))).toBe('strength')
    expect(mainQuality(row('a', '2026-01-01', sets([30, 20], [30, 20])))).toBe('muscular_endurance')
  })
  it('follows an exercise that is always one quality', () => {
    expect(mainQuality(row('a', '2026-01-01', sets([20, 10])), { 'row machine': 'power' })).toBe('power')
  })
})

describe('fillOptions (RFC 0117)', () => {
  const log = [
    row('volume', '2026-01-01', sets([60, 12], [60, 12], [60, 12], [60, 12])),
    row('heavy', '2026-01-05', sets([100, 2], [90, 4])),
    row('hyper', '2026-01-10', sets([65, 10], [65, 9])),
    row('last', '2026-01-15', sets([90, 5], [90, 5])),
    row('other', '2026-01-20', sets([200, 5]), 'Leg Press'),
  ]

  it('offers the last session first, then each kind the log holds', () => {
    const o = fillOptions(log, ' row machine ', false)
    expect(o[0].from).toBe('last')
    expect(pick(o)).toEqual({ last: 'last', strength: 'last', hypertrophy: 'hyper', max_weight: 'heavy', max_volume: 'volume' })
  })
  it('parts equal top weights by reps, then takes the newer', () => {
    const at = (id: string, date: string, reps: number) => row(id, date, sets([100, reps]))
    expect(pick(fillOptions([at('a', '2026-01-01', 4), at('b', '2026-01-02', 3)], 'Row Machine', false)).max_weight).toBe('a')
    expect(pick(fillOptions([at('a', '2026-01-01', 3), at('b', '2026-01-02', 3)], 'Row Machine', false)).max_weight).toBe('b')
  })
  it('has no weight or volume best for bodyweight work', () => {
    expect(pick(fillOptions([row('a', '2026-01-01', sets([0, 8]))], 'Row Machine', false))).toEqual({ last: 'a', hypertrophy: 'a' })
  })
  it('reads holds by their seconds', () => {
    const hold = (id: string, date: string, seconds: number) => row(id, date, [{ weight: 0, reps: 1, seconds }], 'Dead Hang')
    expect(pick(fillOptions([hold('long', '2026-01-01', 50), hold('new', '2026-01-02', 20)], 'Dead Hang', true)))
      .toEqual({ last: 'new', hypertrophy: 'new', muscular_endurance: 'long', max_weight: 'long' })
  })
  it('is empty for a name with no history', () => {
    expect(fillOptions(log, 'Squat', false)).toEqual([])
    expect(fillOptions(log, '  ', false)).toEqual([])
  })
})
