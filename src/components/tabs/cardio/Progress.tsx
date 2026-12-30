import { useState } from 'react'
import { XAxis, YAxis, Tooltip, Line } from 'recharts'
import { TIME_FRAMES } from '../../../constants/app'
import { today } from '../../../lib/day'
import type { CardioPoint, TimeFrame } from '../../../types'
import { useCardioProgress } from '../../../hooks/useCardioView'
import { Card, SecTitle } from '../../ui/Card'
import { Chip } from '../../ui/Chip'
import { SelEl } from '../../ui/Input'
import { CHART, CHART_LINE, CHART_AXIS, CHART_TOOLTIP, hoverDot } from '../../ui/chart'
import { ChartFrame } from '../../ui/ChartFrame'
import { ReadFailed } from '../../ui/ReadFailed'
import type { Lens } from './lens'
import { WinLossRecord } from './WinLossRecord'

/** Recharts clones the `dot` element once per point, null ones included, so
 *  this draws only where the second series has no segment to show the value —
 *  §9's one exception to "no resting dots" (roadmap 056). `from` and not
 *  `points`, which Recharts overwrites with its own on the clone. */
function LoneDot({ from, index, cx, cy }: { from: CardioPoint[]; index?: number; cx?: number; cy?: number }) {
  if (index == null || cx == null || cy == null || !from[index]?.lone) return null
  return <circle cx={cx} cy={cy} r={2} fill={CHART.line2} stroke="none" />
}

/**
 * Duration over time, with a second series on its own axis: pace under the
 * Cardio lens, average heart rate under Sport and All (roadmap 076). The API
 * says what each point is and rolls them up (RFC 0118); every time frame comes
 * in one answer, and a filter asks for its own the first time it is picked.
 */
export function Progress({ lens }: { lens: Lens }) {
  const [filter, setFilter] = useState('All')
  // A window, not all time: the Garmin backfill (roadmap 054) put three years
  // of runs behind this chart, and one point per session over three years is
  // a hairball with the same month-day appearing three times.
  const [frame, setFrame] = useState<TimeFrame>('Last 90 days')
  // The unfiltered answer names the chips, so they stay while a filter's own
  // answer is on its way.
  const all = useCardioProgress(lens, 'All', today())
  const one = useCardioProgress(lens, filter === 'All' ? null : filter, today())
  const { view, failed, retry } = filter === 'All' ? all : one
  if (!all.view) {
    return (
      <Card>
        <SecTitle>Progress</SecTitle>
        {all.failed && <ReadFailed what="Your progress" onRetry={all.retry} />}
      </Card>
    )
  }
  const shown = view?.frames.find(f => f.frame === frame)
  const points = shown?.points ?? []
  const grain = shown?.grain ?? all.view.frames.find(f => f.frame === frame)!.grain
  const { second } = all.view
  const hasSecond = shown?.hasSecond ?? false
  const at = new Map(points.map(p => [p.key, p]))
  // A month of running can pass 1000 min; four digits clip at the 30 px the
  // per-session axis needs.
  const durationAxisWidth = points.some(p => (p.duration ?? 0) >= 1000) ? 36 : 30

  return (
    <Card>
      <SecTitle>Progress</SecTitle>
      {/* Plain type names, no emoji: the marker is chrome here, not data (§7). */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {all.view.filters.map(t => (
          <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>{t}</Chip>
        ))}
        {/* The grain label and the frame select wrap as one unit, so the card
            always says what a point is right beside the frame that set it. */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] text-ink-3">per {grain}</span>
          {/* SelEl is w-full by design; the wrapper gives it its width. */}
          <div className="w-[124px]">
            <SelEl
              aria-label="Time frame"
              value={frame}
              onChange={e => setFrame(e.target.value as TimeFrame)}
              options={TIME_FRAMES.map(f => ({ value: f, label: f }))}
            />
          </div>
        </div>
      </div>
      {/* Keyed by the sport, so a competitor picked for one starts fresh on the next. */}
      {view?.record && <WinLossRecord key={filter} record={view.record} />}
      {failed && <ReadFailed what="This chart" onRetry={retry} />}
      {/* The chart's own height until its answer arrives, so nothing jumps. */}
      {!shown && !failed && <div className="h-[170px]" />}
      {shown && <ChartFrame data={points} empty={shown.empty}>
        <XAxis dataKey="key" tickFormatter={(key: string) => at.get(key)?.label ?? ''} {...CHART_AXIS} />
        <YAxis yAxisId="duration" width={durationAxisWidth} {...CHART_AXIS} />
        {/* The second series gets its own axis: minutes and min/km (or bpm)
            are two scales, and one drawn on the other's is the pretty lie P2
            forbids. */}
        {hasSecond && (
          <YAxis yAxisId="second" orientation="right" width={30} domain={['auto', 'auto']} {...CHART_AXIS} />
        )}
        <Tooltip {...CHART_TOOLTIP} labelFormatter={(key: string) => at.get(key)?.title ?? ''} />
        <Line
          {...CHART_LINE}
          yAxisId="duration"
          dataKey="duration"
          stroke={CHART.line}
          name="Duration (min)"
          // Per session a hole is a value never recorded, not a week with no
          // training, so the line bridges it; rolled up, an empty bucket
          // stays a gap (P2).
          connectNulls={grain === 'session'}
          activeDot={hoverDot(CHART.line)}
        />
        {/* The second series is the pale ink (§9) — solid, because a dash
            means "not data" and is spent on reference lines. */}
        {hasSecond && (
          <Line
            {...CHART_LINE}
            yAxisId="second"
            dataKey="second"
            stroke={CHART.line2}
            name={second.label}
            connectNulls={grain === 'session'}
            // Rolled up, a bucket with no neighbour carrying the series has
            // no line to sit on; per session the line bridges every hole.
            dot={grain === 'session' ? false : <LoneDot from={points} />}
            activeDot={hoverDot(CHART.line2)}
          />
        )}
      </ChartFrame>}
      {hasSecond && (
        <div className="flex items-center gap-3 mt-2">
          <span className="flex items-center gap-1.5 text-[10px] text-ink-3">
            <span className="w-3 h-[1.5px] bg-ink" /> Duration (min)
          </span>
          <span className="flex items-center gap-1.5 text-[10px] text-ink-3">
            <span className="w-3 h-[1.5px]" style={{ background: CHART.line2 }} /> {second.label}
          </span>
        </div>
      )}
    </Card>
  )
}
