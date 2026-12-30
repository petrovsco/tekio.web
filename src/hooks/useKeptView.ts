import { useCallback, useEffect, useState } from 'react'
import { reportError } from '../lib/errorReport'

/** What each view last showed, by what it asked for and on which day. A screen
 *  opened again shows it at once, and asks again only when what the API reads
 *  for it has changed since. Signing out reloads the page, so nothing here
 *  outlives the person. */
const kept = new Map<string, { view: unknown; from: unknown }>()

/** A view the API prints (RFC 0118), asked for when it is first drawn.
 *  `key` names the ask, null for none; `from` is what it reads, compared by
 *  identity, and `ask` fetches it — the caller memoises both. */
export function useKeptView<T>(
  key: string | null, from: unknown, ask: () => Promise<T>,
): { view: T | null; failed: boolean; retry: () => void } {
  const [, redraw] = useState(0)
  const [failed, setFailed] = useState<string | null>(null)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (key === null || kept.get(key)?.from === from) return
    let current = true
    ask().then(
      view => {
        if (!current) return
        kept.set(key, { view, from })
        setFailed(null)
        redraw(n => n + 1)
      },
      (e: unknown) => {
        reportError(e, 'promise')
        if (current) setFailed(key)
      },
    )
    return () => { current = false }
  }, [key, from, ask, tries])

  const view = key === null ? null : (kept.get(key)?.view as T | undefined) ?? null
  const retry = useCallback(() => { setFailed(null); setTries(n => n + 1) }, [])
  return { view, failed: failed !== null && failed === key && !view, retry }
}
