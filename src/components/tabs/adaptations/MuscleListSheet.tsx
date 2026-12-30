import type { MuscleQuality, QualityMap } from '../../../types'
import { BottomSheet, SheetHeader } from '../home/BottomSheet'
import { RAMP } from '../home/GapMap'
import { QUALITY_SHORT } from './labels'

// The per-muscle detail for the selected quality (roadmap 031 §3a, §7 decision
// 5): every leaf muscle, ranked worst first — the same order the map's callouts
// use, with the muscles that did not earn a callout. A ranked list, not a bar
// chart against an arbitrary maximum. Tap a row → Home's muscle drill-in.

interface MuscleListSheetProps {
  quality: MuscleQuality
  /** The list as the API prints it (RFC 0118), worst first. */
  list: QualityMap['list']
  onPick: (muscle: string) => void
  onClose: () => void
}

export default function MuscleListSheet({ quality, list, onPick, onClose }: MuscleListSheetProps) {
  return (
    <BottomSheet label={`${QUALITY_SHORT[quality]} — all muscles`} onClose={onClose}>
      <SheetHeader
        eyebrow="ALL MUSCLES · WORST FIRST"
        title={QUALITY_SHORT[quality]}
        sub={list.sub}
        onClose={onClose}
      />

      <ul className="mt-3 border-t border-hairline">
        {list.rows.map(m => (
          <li key={m.muscle} className="border-b border-hairline">
            <button
              onClick={() => onPick(m.muscle)}
              className="w-full flex items-center gap-2.5 py-2 text-left cursor-pointer"
            >
              <svg width="10" height="10" aria-hidden className="shrink-0">
                <rect x="0.5" y="0.5" width="9" height="9" rx="1" fill={RAMP[m.step]} stroke="#e2e2e0" />
              </svg>
              <span className="grow text-xs font-semibold truncate">{m.muscle}</span>
              <span className="text-xs tabular-nums text-ink">
                {m.value}<span className="text-ink-3">/{list.target}</span>
              </span>
              <span className={`w-[64px] text-right text-[10px] ${m.never ? 'text-signal font-semibold' : 'text-ink-2'}`}>
                {m.note}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.rows.length === 0 && <p className="text-xs text-ink-3 text-center py-6">No muscle groups yet.</p>}
    </BottomSheet>
  )
}
