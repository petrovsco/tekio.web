import { useCallback, useEffect, useState } from 'react'
import type { ReadRows } from '@tekio/core'
import { reportError } from '../lib/errorReport'
import { useReadRows } from './useReadRows'

/** What each sheet last showed, by what it asked for and on which day. A sheet
 *  opened again shows it at once, and asks again only when a row has changed
 *  since. Signing out reloads the page, so nothing here outlives the person. */
const kept = new Map<string, { view: unknown; from: ReadRows }>()

/** A drill-in sheet's view (RFC 0118), asked for when the sheet opens: there
 *  is one per muscle and per quality, so none is fetched before it is tapped. */
export function useSheetView<Id extends string, T>(
  kind: string, id: Id, date: string, load: (id: Id, date: string) => Promise<T>,
): { view: T | null; failed: boolean; retry: () => void } {
  const rows = useReadRows()
  const key = `${kind}|${id}|${date}`
  const [, redraw] = useState(0)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (kept.get(key)?.from === rows) return
    let current = true
    load(id, date).then(
      view => {
        if (!current) return
        kept.set(key, { view, from: rows })
        setFailed(false)
        redraw(n => n + 1)
      },
      (e: unknown) => {
        reportError(e, 'promise')
        if (current) setFailed(true)
      },
    )
    return () => { current = false }
  }, [key, id, date, load, rows, tries])

  const view = (kept.get(key)?.view as T | undefined) ?? null
  const retry = useCallback(() => { setFailed(false); setTries(n => n + 1) }, [])
  return { view, failed: failed && !view, retry }
}
