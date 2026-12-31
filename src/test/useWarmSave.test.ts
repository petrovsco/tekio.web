import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useWarmSave } from '../hooks/useWarmSave'
import { loadLiftView } from '../lib/db/views'

vi.mock('../lib/db/views', () => ({ loadLiftView: vi.fn(() => Promise.resolve({})) }))
const asked = vi.mocked(loadLiftView)

const look = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-01-05T10:00:00') }); asked.mockClear() })
afterEach(() => vi.useRealTimers())

describe('useWarmSave', () => {
  it('asks for the lift on the form when the app is looked at again, and only then', () => {
    const { rerender, unmount } = renderHook(({ ex, id }) => useWarmSave(ex, id), { initialProps: { ex: 'Row', id: undefined as string | undefined } })
    look('hidden')
    expect(asked).not.toHaveBeenCalled()
    rerender({ ex: 'Squat', id: 'e1' })
    look('visible')
    expect(asked.mock.calls).toEqual([['Squat', '2026-01-05', 'e1']])
    unmount()
    vi.advanceTimersByTime(60_000)
    look('visible')
    expect(asked).toHaveBeenCalledTimes(1)
  })

  it('does not ask again within half a minute, nor for a form with no lift', () => {
    const { rerender } = renderHook(({ ex }) => useWarmSave(ex), { initialProps: { ex: '' } })
    look('visible')
    expect(asked).not.toHaveBeenCalled()
    rerender({ ex: 'Squat' })
    look('visible')
    vi.advanceTimersByTime(10_000)
    look('visible')
    expect(asked).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(30_000)
    look('visible')
    expect(asked).toHaveBeenCalledTimes(2)
  })

  it('keeps a failure to itself and tries again at the next look', async () => {
    asked.mockRejectedValueOnce(new Error('offline'))
    renderHook(() => useWarmSave('Squat'))
    look('visible')
    await vi.advanceTimersByTimeAsync(0)
    look('visible')
    expect(asked).toHaveBeenCalledTimes(2)
  })
})
