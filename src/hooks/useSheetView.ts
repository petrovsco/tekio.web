import { useCallback } from 'react'
import { useKeptView } from './useKeptView'
import { useReadRows } from './useReadRows'

/** A drill-in sheet's view (RFC 0118), asked for when the sheet opens: there
 *  is one per muscle and per quality, so none is fetched before it is tapped. */
export function useSheetView<Id extends string, T>(
  kind: string, id: Id, date: string, load: (id: Id, date: string) => Promise<T>,
): { view: T | null; failed: boolean; retry: () => void } {
  const ask = useCallback(() => load(id, date), [load, id, date])
  return useKeptView(`${kind}|${id}|${date}`, useReadRows(), ask)
}
