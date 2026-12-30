import type { AdaptationsView, HowToTrain } from '../../../types'
import { BottomSheet, SheetHeader } from '../home/BottomSheet'

// "How to train it" for one adaptation (roadmap 031 §3a, §7 decision 5): the
// rx block summoned where the question is raised (P1) instead of parked in a
// collapsed guide at the bottom of the page. T2 — lazy, opened on intent. Its
// words come with the screen's view, so it opens on them at once.

interface RxSheetProps extends Pick<AdaptationsView['howTo'], 'principle' | 'credit'> {
  how: HowToTrain
  onClose: () => void
}

export default function RxSheet({ how, principle, credit, onClose }: RxSheetProps) {
  return (
    <BottomSheet label={`How to train ${how.title}`} onClose={onClose}>
      <SheetHeader eyebrow="HOW TO TRAIN IT" title={how.title} sub={how.summary} onClose={onClose} />

      <div className="mt-3 border border-line rounded-[3px] px-2.5 py-2">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {how.rows.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-3 pt-px">{label}</dt>
              <dd className="text-xs leading-[1.4] text-ink text-right text-pretty">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-[1.4] text-ink-2 italic mt-2.5 text-pretty">{how.cue}</p>
      </div>

      {how.note && <p className="text-xs leading-[1.4] text-ink-2 mt-2.5 text-pretty">{how.note}</p>}

      <div className="mt-3 pt-2.5 border-t border-hairline">
        <p className="text-[11px] leading-[1.4] text-ink-2 text-pretty">{principle}</p>
        <p className="text-[10px] leading-[1.4] text-ink-3 mt-2 text-pretty">{credit}</p>
      </div>
    </BottomSheet>
  )
}
