import type { FinishView } from '../../../types'
import { GapMap } from '../home/GapMap'

/** Before and after, side by side, and the sets each reached muscle gains
 *  (RFC 0115), as the API prints it: what this entry did to Home's read, at the
 *  moment it is logged. */
export function FinishMaps({ change }: { change: NonNullable<FinishView['change']> }) {
  const trained = new Set(change.trained)
  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        {change.maps.map(m => (
          <div key={m.label}>
            <div className="text-[10px] tracking-[0.08em] uppercase text-ink-2 mb-0.5">{m.label}</div>
            <GapMap zones={m.zones} zeroData={false} trained={trained} compact />
          </div>
        ))}
      </div>
      <table className="w-full mt-2 text-[12px] text-ink tabular-nums">
        <caption className="text-left text-[10px] text-ink-2 pb-1">{change.caption}</caption>
        <tbody>
          {change.rows.map(r => (
            <tr key={r.muscle} className="border-t border-hairline">
              <td className="py-1 font-semibold tracking-[0.04em]">{r.muscle}</td>
              <td className="py-1 text-right text-ink-2">{r.before}</td>
              <td className="py-1 w-6 text-center text-ink-2" aria-label="to">→</td>
              <td className="py-1 w-8 text-right font-semibold">{r.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* "This exercise: mostly hypertrophy, 6 of 6 sets." */}
      <div className="mt-2 text-[12px] text-ink leading-snug">
        {change.mix.map(m => (
          <p key={m.label}>
            <span className="text-ink-2">{m.label}:</span> mostly <span className="font-semibold">{m.mostly}</span>
            <span className="text-ink-2">, {m.count}</span>
          </p>
        ))}
      </div>
    </div>
  )
}
