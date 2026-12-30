import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PlannedExercise, WeightEntry } from '../types'

// RFC 0098: a planned exercise never counts. Plans live in their own table and
// their own store list, held here; that no read takes one is tested in
// tekio.api, beside the reads.

vi.mock('../lib/db/plans', () => ({
  loadPlans: vi.fn(async () => []),
  savePlan: vi.fn(async (p: { date: string; exercise: string; targets: PlannedExercise['targets'] }) =>
    ({ id: 'plan-1', plannedBy: 'user', ...p })),
  markPlanLogged: vi.fn(async () => {}),
  deletePlan: vi.fn(async () => {}),
}))
vi.mock('../lib/db/weights', () => ({
  loadWeights: vi.fn(async () => []),
  saveWeightEntry: vi.fn(),
  deleteWeightEntry: vi.fn(async () => {}),
  updateWeightEntry: vi.fn(),
}))

const { useAppStore } = await import('../store/app')

const TODAY = '2026-08-30'
const logged: WeightEntry = { id: 'se-1', date: TODAY, exercise: 'Curls', sets: [{ weight: 20, reps: 10 }] }

describe('planned exercises never count (RFC 0098)', () => {
  beforeEach(() => useAppStore.setState({ weights: [logged], plans: [] }))

  it('planning work leaves the log exactly as it was', async () => {
    await useAppStore.getState().addPlan({
      date: TODAY, exercise: 'Squat', targets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }],
    })
    expect(useAppStore.getState().plans).toHaveLength(1)
    expect(useAppStore.getState().weights).toEqual([logged])
  })

  it('a plan whose logged entry is deleted is a plan again', async () => {
    useAppStore.setState({
      plans: [{ id: 'plan-1', date: TODAY, exercise: 'Curls', targets: [], plannedBy: 'user', loggedAs: 'se-1' }],
    })
    await useAppStore.getState().removeWeightEntry('se-1')
    expect(useAppStore.getState().plans[0].loggedAs).toBeUndefined()
    expect(useAppStore.getState().weights).toEqual([])
  })
})
