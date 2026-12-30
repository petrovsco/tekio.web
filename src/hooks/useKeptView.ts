import { useCallback, useEffect, useState } from 'react'
import { reportError } from '../lib/errorReport'

/** What each view last showed, by what it asked for and on which day. A screen
 *  opened again shows it at once, and asks again only when what the API reads
 *  for it has changed since. Signing out reloads the page, so nothing here
 *  outlives the person. */
const kept = new Map<string, { view: unknown; from: From }>()

/** The rows a view reads: a list of them, or named lists. */
type From = object | null

const parts = (from: object): unknown[] => (Array.isArray(from) ? from : Object.values(from))

/** Whether two asks read the same rows, each compared by identity, so a screen
 *  opened again does not ask for what it already has. */
const sameRows = (a: From | undefined, b: From): boolean => {
  if (a === b) return true
  if (!a || !b) return false
  const x = parts(a), y = parts(b)
  return x.length === y.length && x.every((v, i) => v === y[i])
}

/** A view the API prints (RFC 0118), asked for when it is first drawn.
 *  `key` names the ask, null for none; `from` is what it reads and `ask`
 *  fetches it — the caller memoises both. The last answer stays while a new
 *  one is on its way; `fresh` says it is not one of those. */
export function useKeptView<T>(
  key: string | null, from: From, ask: () => Promise<T>,
): { view: T | null; fresh: boolean; failed: boolean; retry: () => void } {
  const [, redraw] = useState(0)
  const [failed, setFailed] = useState<string | null>(null)
  const [tries, setTries] = useState(0)
  // The same rows in a new list are not a reason to drop an ask on its way.
  const [rows, setRows] = useState(from)
  if (!sameRows(rows, from)) setRows(from)

  useEffect(() => {
    if (key === null || (kept.has(key) && sameRows(kept.get(key)!.from, rows))) return
    let current = true
    ask().then(
      view => {
        if (!current) return
        kept.set(key, { view, from: rows })
        setFailed(null)
        redraw(n => n + 1)
      },
      (e: unknown) => {
        reportError(e, 'promise')
        if (current) setFailed(key)
      },
    )
    return () => { current = false }
  }, [key, rows, ask, tries])

  const last = key === null ? undefined : kept.get(key)
  const view = (last?.view as T | undefined) ?? null
  const retry = useCallback(() => { setFailed(null); setTries(n => n + 1) }, [])
  return { view, fresh: !!last && sameRows(last.from, from), failed: failed !== null && failed === key && !view, retry }
}
