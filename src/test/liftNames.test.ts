import { describe, it, expect } from 'vitest'
import type { LiftsView } from '@tekio/core/catalogue'
import { liftNames } from '../lib/liftNames'

const view: LiftsView = {
  date: '2026-12-30',
  lifts: [
    { name: 'Bench Press', spellings: ['Flat Bench'], timed: false, from: 'log' },
    { name: 'Plank', spellings: ['Front Hold', 'Flat Bench'], timed: true, from: 'catalogue' },
    { name: 'Kettlebell Swing', spellings: ['KB Swing', 'Plank'], timed: false, from: 'spelling' },
    { name: 'Dead Hang', spellings: [], timed: true, from: 'named' },
  ],
  movements: [],
}

describe('the lifts a typed name is matched against', () => {
  const names = liftNames(view)

  it('finds a lift by its name or a spelling, ignoring case and punctuation', () => {
    expect(names.find('bench-press')?.name).toBe('Bench Press')
    expect(names.find(' kb swing ')?.name).toBe('Kettlebell Swing')
    expect(names.find('Zercher Squat')).toBeNull()
    expect(names.find(' - ')).toBeNull()
  })

  it('takes a name over a spelling, and an earlier lift over a later one', () => {
    expect(names.find('plank')?.name).toBe('Plank')
    expect(names.find('Flat Bench')?.name).toBe('Bench Press')
  })

  it('offers neither a lift only a spelling points at nor one only named, but knows both', () => {
    expect(names.suggestions).toEqual(['Bench Press', 'Plank'])
    expect(names.aliases).toContainEqual({ alias: 'KB Swing', canonicalName: 'Kettlebell Swing', isOwn: false })
    expect(names.find('dead hang')?.timed).toBe(true)
  })
})
