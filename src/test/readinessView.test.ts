import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReadinessView } from '@tekio/core'

const answers: Array<{ resolve: (v: ReadinessView) => void; reject: (e: unknown) => void }> = []
vi.mock('../lib/db/views', () => ({
  loadReadinessView: () => new Promise<ReadinessView>((resolve, reject) => { answers.push({ resolve, reject }) }),
}))
vi.mock('../lib/errorReport', () => ({ reportError: () => null }))

const { useReadinessView, fetchReadinessView, sameInputs } = await import('../store/readinessView')

const view = (missing: string) => ({ missing }) as ReadinessView

describe('the readiness sheet as the API prints it (RFC 0118)', () => {
  beforeEach(() => {
    answers.length = 0
    useReadinessView.setState({ view: null, date: null, from: null, failed: false })
  })

  it('keeps the answer of the latest ask when an earlier one lands after it', async () => {
    const first = fetchReadinessView('2026-12-30', [])
    const second = fetchReadinessView('2026-12-30', [])
    answers[1].resolve(view('newer'))
    await second
    answers[0].resolve(view('older'))
    await first
    expect(useReadinessView.getState().view?.missing).toBe('newer')
  })

  it('leaves the last view on screen when an ask fails', async () => {
    const ok = fetchReadinessView('2026-12-30', [])
    answers[0].resolve(view('shown'))
    await ok
    const bad = fetchReadinessView('2026-12-30', [])
    answers[1].reject(new Error('/api/view/readiness answered 500'))
    await bad
    expect(useReadinessView.getState().view?.missing).toBe('shown')
    expect(useReadinessView.getState().failed).toBe(true)
  })

  it('asks again only when something it reads is a different value', () => {
    const sleep: unknown[] = []
    expect(sameInputs(null, [sleep])).toBe(false)
    expect(sameInputs([sleep, 'monday'], [sleep, 'monday'])).toBe(true)
    expect(sameInputs([sleep, 'monday'], [[], 'monday'])).toBe(false)
    expect(sameInputs([sleep, 'monday'], [sleep, 'sunday'])).toBe(false)
  })
})
