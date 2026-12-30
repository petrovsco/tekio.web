import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { HomeView, PlannedExercise } from '@tekio/core'

const answers: Array<{ resolve: (v: HomeView) => void; reject: (e: unknown) => void }> = []
vi.mock('../lib/db/views', () => ({
  loadHomeView: () => new Promise<HomeView>((resolve, reject) => { answers.push({ resolve, reject }) }),
}))
vi.mock('../lib/errorReport', () => ({ reportError: () => null }))

const { useHomeView, fetchHomeView } = await import('../store/homeView')
const { useHomeViewFor } = await import('../hooks/useHomeView')
const { useAppStore } = await import('../store/app')

const view = (verdict: string) => ({ verdict: { text: verdict, sub: '' } }) as HomeView

describe('Home as the API prints it (RFC 0118)', () => {
  beforeEach(() => {
    answers.length = 0
    useHomeView.setState({ view: null, key: null, from: null, failed: false })
  })

  it('keeps the answer of the latest ask when an earlier one lands after it', async () => {
    const first = fetchHomeView('2026-12-30', '2026-12-29', null)
    const second = fetchHomeView('2026-12-30', '2026-12-29', null)
    answers[1].resolve(view('newer'))
    await second
    answers[0].resolve(view('older'))
    await first
    expect(useHomeView.getState().view?.verdict.text).toBe('newer')
    expect(useHomeView.getState().key).toBe('2026-12-30|2026-12-29')
  })

  it('leaves the last view on screen when an ask fails', async () => {
    const ok = fetchHomeView('2026-12-30', '2026-12-29', null)
    answers[0].resolve(view('shown'))
    await ok
    const bad = fetchHomeView('2026-12-30', '2026-12-29', null)
    answers[1].reject(new Error('/api/view/home answered 500'))
    await bad
    expect(useHomeView.getState().view?.verdict.text).toBe('shown')
    expect(useHomeView.getState().failed).toBe(true)
  })
  it('asks again when the day\'s plan changes, and not for another day\'s', async () => {
    const plan = (id: string, date: string, extra: Partial<PlannedExercise> = {}): PlannedExercise =>
      ({ id, date, exercise: 'Back Squat', targets: [], plannedBy: 'user', ...extra })
    const set = (plans: PlannedExercise[]) => act(() => useAppStore.setState({ plans }))
    useAppStore.setState({ loading: false, plans: [] })
    const { unmount } = renderHook(() => useHomeViewFor('2026-12-30', '2026-12-29'))
    await act(async () => answers[0].resolve(view('first')))
    set([plan('a', '2026-12-31')])
    expect(answers).toHaveLength(1)
    set([plan('a', '2026-12-31'), plan('b', '2026-12-30')])
    expect(answers).toHaveLength(2)
    await act(async () => answers[1].resolve(view('with the plan')))
    set([plan('b', '2026-12-30', { loggedAs: 'w1' })])
    expect(answers).toHaveLength(3)
    unmount()
  })
})
