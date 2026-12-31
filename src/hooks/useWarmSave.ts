import { useEffect, useRef } from 'react'
import { loadLiftView } from '../lib/db/views'
import { today } from '../lib/day'

/** Coming back sooner than this finds the connections still open. */
const STILL_WARM_MS = 30_000

/**
 * Between two sets the phone lies locked, and its connection to the API and the
 * API's to the database go idle, so the first set ticked after a rest waited
 * several times longer than the next. When the app is looked at again, this
 * asks for the lift on the form and drops the answer: a small read of the same
 * tables a save goes through, which opens those connections before the tick.
 */
export function useWarmSave(exercise: string, entry?: string) {
  const lift = useRef({ exercise, entry })
  useEffect(() => { lift.current = { exercise, entry } }, [exercise, entry])

  useEffect(() => {
    let last = -Infinity
    const warm = () => {
      const { exercise, entry } = lift.current
      if (document.visibilityState !== 'visible' || !exercise || Date.now() - last < STILL_WARM_MS) return
      last = Date.now()
      // Nothing waits for it and nothing shows it, so a failure is no report:
      // the save says for itself whether it went in. The next look tries again.
      loadLiftView(exercise, today(), entry).catch(() => { last = -Infinity })
    }
    document.addEventListener('visibilitychange', warm)
    return () => document.removeEventListener('visibilitychange', warm)
  }, [])
}
