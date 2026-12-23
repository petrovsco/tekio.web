import { ADAPTATION_MAP, MUSCLE_SET_TARGET, MUSCLE_WINDOW_DAYS, type MuscleState } from '@tekio/core'
import { fmtSets } from '../../../lib/utils'
import { muscleShort } from '@tekio/core'
import { GapMap } from '../home/GapMap'
import { muscleChanges, type QualityMix } from '../../../lib/muscleChanges'

/** Before and after, side by side, and the sets each reached muscle gains
 *  (RFC 0115): what this entry did to Home's read, at the moment it is logged. */
export function FinishMaps({ before, after, entryMix, windowMix, what }: {
  before: MuscleState[]
  after: MuscleState[]
  entryMix: QualityMix
  windowMix: QualityMix
  /** "This exercise", "This superset". */
  what: string
}) {
  const changes = muscleChanges(before, after)
  if (!changes.length) return null
  const trained = new Set(changes.map(c => c.name))
  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        {([['Before', before], ['After', after]] as const).map(([label, states]) => (
          <div key={label}>
            <div className="text-[10px] tracking-[0.08em] uppercase text-ink-2 mb-0.5">{label}</div>
            <GapMap states={states} zeroData={false} trained={trained} compact />
          </div>
        ))}
      </div>
      <table className="w-full mt-2 text-[12px] text-ink tabular-nums">
        <caption className="text-left text-[10px] text-ink-2 pb-1">
          Sets in the last {MUSCLE_WINDOW_DAYS} days. Target is {MUSCLE_SET_TARGET}.
        </caption>
        <tbody>
          {changes.slice(0, 6).map(c => (
            <tr key={c.name} className="border-t border-hairline">
              <td className="py-1 font-semibold tracking-[0.04em]">{muscleShort(c.name)}</td>
              <td className="py-1 text-right text-ink-2">{fmtSets(c.before)}</td>
              <td className="py-1 w-6 text-center text-ink-2" aria-label="to">→</td>
              <td className="py-1 w-8 text-right font-semibold">{fmtSets(c.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 text-[12px] text-ink leading-snug">
        <MixLine label={what} mix={entryMix} />
        <MixLine label={`Last ${MUSCLE_WINDOW_DAYS} days`} mix={windowMix} />
      </div>
    </div>
  )
}

/** "This exercise: mostly hypertrophy, 6 of 6 sets." */
function MixLine({ label, mix }: { label: string; mix: QualityMix }) {
  if (!mix.top.length) return null
  const names = mix.top.map(q => ADAPTATION_MAP[q].label.toLowerCase())
  const named = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
  return (
    <p>
      <span className="text-ink-2">{label}:</span> mostly <span className="font-semibold">{named}</span>
      <span className="text-ink-2">, {mix.sets} of {mix.of} sets</span>
    </p>
  )
}
