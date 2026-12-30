import { describe, it, expect } from 'vitest'
import type { PlannedSession } from '../types'
import { planChips, planTitle } from '../components/tabs/plans/planText'

// RFC 0104: how a cardio or mobility plan reads on its card. Reading plans
// back from their table is tested in tekio.api, beside its database layer.

describe('planned sessions (RFC 0104)', () => {
  it('prints a cardio plan\'s target and a mobility plan\'s stretches', () => {
    const cardio: PlannedSession = {
      id: 'c', date: '2026-10-12', kind: 'cardio', name: 'Running', plannedBy: 'agent',
      duration: 40, distance: 6, format: 'intervals', boutSeconds: 240,
    }
    const mobility: PlannedSession = {
      id: 'm', date: '2026-10-11', kind: 'mobility', name: '', plannedBy: 'agent',
      stretches: [{ name: 'Hip flexor stretch', duration: 3 }, { name: 'T-spine rotation', duration: 0 }],
    }
    expect(planChips(cardio)).toEqual(['40 min', '6 km', 'Intervals, 4:00 bouts'])
    expect(planChips(mobility)).toEqual(['Hip flexor stretch 3 min', 'T-spine rotation'])
    expect(planTitle(mobility)).toBe('Mobility')
  })
})
