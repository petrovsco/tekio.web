import { describe, it, expect } from 'vitest'
import type { MuscleState } from '@tekio/core'
import { muscleChanges, qualityMix } from '../lib/muscleChanges'

const st = (name: string, sets: number): MuscleState =>
  ({ id: name, name, parentId: null, leaf: true, sets, daysSince: null, recovering: false, fillFraction: sets / 20 })

describe('muscleChanges (RFC 0115)', () => {
  it('lists only the muscles whose sets rose, most moved first', () => {
    const before = [st('Quadriceps', 7), st('Hamstrings', 0), st('Calves', 0), st('Chest', 4)]
    const after = [st('Quadriceps', 10), st('Hamstrings', 3), st('Calves', 1.5), st('Chest', 4)]
    expect(muscleChanges(before, after)).toEqual([
      { name: 'Hamstrings', before: 0, after: 3 },
      { name: 'Quadriceps', before: 7, after: 10 },
      { name: 'Calves', before: 0, after: 1.5 },
    ])
  })
  it('is empty when nothing moved', () => {
    expect(muscleChanges([st('Chest', 4)], [st('Chest', 4)])).toEqual([])
  })
})

describe('qualityMix (RFC 0115)', () => {
  it('names the quality with the most sets', () => {
    expect(qualityMix({ strength: 2, hypertrophy: 6, muscular_endurance: 0, power: 0 }, 6))
      .toEqual({ top: ['hypertrophy'], sets: 6, of: 6 })
  })
  it('keeps ties together, and is empty with no sets', () => {
    expect(qualityMix({ strength: 4, hypertrophy: 4, muscular_endurance: 0, power: 0 }, 5).top).toEqual(['strength', 'hypertrophy'])
    expect(qualityMix({ strength: 0, hypertrophy: 0, muscular_endurance: 0, power: 0 }, 0).top).toEqual([])
  })
})
