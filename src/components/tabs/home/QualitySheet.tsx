import type { QualitySessionRow, WholeBodyQuality } from '../../../types'
import { today } from '../../../lib/day'
import { useAppStore } from '../../../store/app'
import { useSheetView } from '../../../hooks/useSheetView'
import { loadQualityView } from '../../../lib/db/views'
import { BottomSheet, SheetHeader } from './BottomSheet'
import { ReadFailed } from '../../ui/ReadFailed'
import { QUALITY_SHORT } from '../adaptations/labels'

// The whole-body quality drill-in (T2): what a tap on a VO₂MAX / ANAEROBIC /
// ENDURANCE tile reveals — the sessions inside the coverage window that
// credited it, as the API prints them (RFC 0118). Tap a row to correct it.

interface QualitySheetProps {
  quality: WholeBodyQuality
  onClose: () => void
}

export default function QualitySheet({ quality, onClose }: QualitySheetProps) {
  const { view, failed, retry } = useSheetView('quality', quality, today(), loadQualityView)

  return (
    <BottomSheet onClose={onClose} label={QUALITY_SHORT[quality]}>
      <SheetHeader
        eyebrow={view?.eyebrow ?? QUALITY_SHORT[quality]}
        title={view?.title}
        sub={view?.sub ?? undefined}
        onClose={onClose}
        className="mb-2"
      />
      {failed && <ReadFailed what="These sessions" onRetry={retry} className="mt-1 mb-3" />}

      {view && view.rows.length > 0 && (
        <div className="border-t border-line">
          {view.rows.map(r => <SessionRow key={`${r.kind}-${r.id}`} row={r} />)}
        </div>
      )}

      {view?.last && (
        <div className="mt-2.5">
          <div className="text-[9px] font-bold tracking-[0.1em] text-ink-3">{view.last.label}</div>
          <div className="border-t border-line mt-1">
            <SessionRow row={view.last.row} />
          </div>
        </div>
      )}

      {view && (
        <div className="text-[9px] text-ink-3 mt-2.5 text-pretty">
          Cardio and sport sessions, classified the way the tile counts them. Tap
          one to correct it.
        </div>
      )}
    </BottomSheet>
  )
}

/** One credited session, tap to correct it: the row names its log entry. */
function SessionRow({ row: r }: { row: QualitySessionRow }) {
  const openEditModal = useAppStore(s => s.openEditModal)
  const edit = () => {
    const { cardio, sports } = useAppStore.getState()
    if (r.kind === 'cardio') {
      const record = cardio.find(e => e.id === r.id)
      if (record) openEditModal({ type: 'cardio', record })
    } else {
      const record = sports.find(e => e.id === r.id)
      if (record) openEditModal({ type: 'sport', record })
    }
  }
  return (
    <button
      onClick={edit}
      className="w-full flex items-baseline justify-between gap-3 py-2 border-b border-line text-left cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold truncate">{r.name}</div>
        <div className="text-[9px] text-ink-2 mt-0.5">
          {r.facts}
          {r.also && <span className="text-ink-3"> · also {r.also}</span>}
        </div>
      </div>
      <span className="text-[10px] text-ink-2 shrink-0">{r.day}</span>
    </button>
  )
}
