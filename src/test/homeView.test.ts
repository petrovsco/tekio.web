import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HomeView } from '@tekio/core'

const answers: Array<{ resolve: (v: HomeView) => void; reject: (e: unknown) => void }> = []
vi.mock('../lib/db/views', () => ({
  loadHomeView: () => new Promise<HomeView>((resolve, reject) => { answers.push({ resolve, reject }) }),
}))
vi.mock('../lib/errorReport', () => ({ reportError: () => null }))

const { useHomeView, fetchHomeView } = await import('../store/homeView')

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
})
