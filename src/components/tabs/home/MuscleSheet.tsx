import { useEffect, useMemo, useState } from 'react'
import type { LiftSet, MuscleDimension, MuscleStanding, MuscleView, MuscleWeek, LiftName, PatternKey } from '../../../types'
import { useAppStore } from '../../../store/app'
import { today } from '../../../lib/day'
import { isTimedSet } from '../../../lib/sets'
import { normaliseExerciseName as norm } from '../../../lib/liftNames'
import { useSheetView } from '../../../hooks/useSheetView'
import { useLiftNames, useMuscleLifts } from '../../../hooks/useWeightsView'
import { loadMuscleView } from '../../../lib/db/views'
import { BottomSheet, SheetHeader } from './BottomSheet'
import { ReadFailed } from '../../ui/ReadFailed'
import { Icon } from '../../ui/Icon'
import { RAMP } from './GapMap'
import { MovementQuestion } from '../weights/MovementQuestion'

// The muscle drill-in (T2, roadmap 018 unit 3): what a tap on the map reveals.
// Logging goes through an exercise on purpose — sets classify into adaptations
// by rep range, so a bare set count would write data no read can use.

const FOOT_BTN = 'w-full min-h-[48px] rounded-[3px] text-[14px] font-bold cursor-pointer disabled:opacity-45'
const FOOT_BTN_SOLID = `${FOOT_BTN} border border-ink bg-ink text-white`
const FOOT_BTN_OUTLINE = `${FOOT_BTN} border border-ink bg-white text-ink`
/** How long "N sets saved · Undo" stays up after a save. */
const SAVED_NOTE_MS = 6000

/** A first set to step from: eight reps, or a 30 s hold, at bodyweight. */
const startRow = (timed: boolean): LiftSet => (timed ? { reps: 1, seconds: 30, weight: 0 } : { reps: 8, weight: 0 })

interface MuscleSheetProps {
  muscle: string
  onClose: () => void
}

/** A row of the exercise list; no `sets` to start from when it was never
 *  logged, or does not count for the muscle. */
interface Choice {
  name: string
  line: string
  today: boolean
  timed: boolean
  sets: LiftSet[]
}

/** Lifts a search finds beside the muscle's own: the ones logged and the
 *  catalogue's. One that is only on file still gets the movement question. */
const searchable = (l: LiftName) => l.from === 'log' || l.from === 'catalogue'

export default function MuscleSheet({ muscle, onClose }: MuscleSheetProps) {
  const addWeightEntry = useAppStore(s => s.addWeightEntry)

  // What the sheet prints, from the API (RFC 0118): the read, and the lifts
  // that can be logged for the muscle, asked for together so the list is there
  // by the time it is opened.
  const { view, failed, retry } = useSheetView('muscle', muscle, today(), loadMuscleView)
  const lifts = useMuscleLifts(muscle, today())
  const { names, failed: namesFailed, retry: retryNames } = useLiftNames(today())

  // The sheet in steps (RFC 0100): the read, then which exercise, then its
  // sets. A save lands back on the exercise list, ready for the next one.
  const [step, setStep] = useState<'read' | 'pick' | 'sets'>('read')
  // The picked exercise travels by name, not index — saving re-ranks the list.
  const [picked, setPicked] = useState<{ name: string; fromLast: boolean } | null>(null)
  const [rows, setRows] = useState<LiftSet[]>([])
  // Whether the picked lift is a hold, counted in seconds (RFC 0107).
  const [timed, setTimedState] = useState(false)
  const setTimed = (t: boolean) => {
    setTimedState(t)
    setRows(rs => rs.map(r => (isTimedSet(r) === t ? r : { ...startRow(t), weight: r.weight })))
  }
  const [query, setQuery] = useState('')
  // The movement question's answer for a name nothing knows (RFC 0074).
  const [pattern, setPattern] = useState<PatternKey | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<{ id: string; exercise: string; count: number } | null>(null)
  const removeWeightEntry = useAppStore(s => s.removeWeightEntry)
  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(null), SAVED_NOTE_MS)
    return () => window.clearTimeout(t)
  }, [saved])

  // Every exercise that can feed this muscle, as the API orders them. Search
  // covers the whole catalogue and everything logged, by name or by any of its
  // spellings; a match that does not train this muscle says so.
  const choices = lifts.view?.lifts
  const q = norm(query)
  const shown = useMemo((): Choice[] => {
    if (!choices) return []
    if (!q) return choices
    const spellings = new Map(names?.lifts.map(l => [norm(l.name), l.spellings.map(norm)]))
    const hit = (name: string) => norm(name).includes(q) || (spellings.get(norm(name)) ?? []).some(sp => sp.includes(q))
    const own = new Set(choices.map(c => norm(c.name)))
    const others = (names?.lifts ?? [])
      .filter(l => searchable(l) && !own.has(norm(l.name)))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(l => ({ name: l.name, line: `does not count for ${muscle}`, today: false, timed: l.timed, sets: [] }))
    return [...choices, ...others].filter(c => hit(c.name))
  }, [q, choices, names, muscle])
  // A typed name nothing knows, once there is a list to know it by.
  const unknown = (name: string) => {
    const lift = names?.find(name)
    return !!names && (!lift || lift.from === 'file' || lift.from === 'named')
  }
  const newName = q && unknown(query) ? query.trim() : null

  const pick = (c: Pick<Choice, 'name' | 'timed' | 'sets'>) => {
    setPicked({ name: c.name, fromLast: c.sets.length > 0 })
    setPattern(null)
    // Prefilled from last time; an exercise never logged starts at one
    // bodyweight set for the stepper to move.
    setTimedState(c.timed)
    setRows(c.sets.length ? c.sets.map(r => ({ ...r })) : [startRow(c.timed)])
    setStep('sets')
  }
  const editRow = (i: number, patch: Partial<LiftSet>) =>
    setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const save = async () => {
    if (!picked || rows.length === 0 || saving) return
    setSaving(true)
    try {
      const entry = await addWeightEntry({ date: today(), exercise: picked.name, sets: rows }, pattern ?? undefined)
      setSaved({ id: entry.id, exercise: picked.name, count: rows.length })
      setPicked(null)
      setQuery('')
      setStep('pick')
    } finally {
      setSaving(false)
    }
  }
  const undo = async () => {
    if (!saved) return
    setSaved(null)
    await removeWeightEntry(saved.id)
  }

  const savedNote = saved && (
    <div className="flex items-center justify-between gap-2 min-h-[44px] mb-2 pl-3 rounded-[3px] bg-ink text-white text-[13px]" role="status">
      <span className="min-w-0 truncate">{saved.exercise}: {saved.count} sets saved</span>
      <button onClick={undo} className="min-h-[44px] px-3.5 font-bold underline cursor-pointer">Undo</button>
    </div>
  )

  const stepHeader = (title: string, back: () => void) => (
    <div className="flex items-center gap-1">
      <button onClick={back} aria-label="Back" className="min-w-[44px] min-h-[44px] -ml-3 flex items-center justify-center cursor-pointer">
        <Icon name="arrowRight" size={18} className="text-ink-2 rotate-180" />
      </button>
      <span className="grow min-w-0 truncate text-[10px] font-bold tracking-[0.12em] text-ink-3">{title}</span>
      <button onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-end cursor-pointer">
        <Icon name="close" size={18} className="text-ink-2" />
      </button>
    </div>
  )

  if (step === 'pick') {
    return (
      <BottomSheet
        onClose={onClose}
        label={`Log sets for ${muscle}`}
        footer={<>{savedNote}<button onClick={() => setStep('read')} className={FOOT_BTN_OUTLINE}>Done</button></>}
      >
        {stepHeader(saved || choices?.some(c => c.today) ? `ADD ANOTHER FOR ${muscle.toUpperCase()}` : `LOG SETS FOR ${muscle.toUpperCase()}`, () => setStep('read'))}
        <label className="flex items-center gap-2 min-h-[44px] mt-1 mb-1.5 px-2.5 border border-ink rounded-[3px]">
          <Icon name="search" size={14} className="text-ink-3 shrink-0" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search exercises"
            aria-label="Search exercises"
            className="grow min-w-0 bg-transparent outline-none text-[14px] py-2"
          />
        </label>
        {shown.map(c => (
          <button
            key={c.name}
            onClick={() => pick(c)}
            className="w-full flex items-center gap-2 min-h-[52px] border-b border-line text-left cursor-pointer"
          >
            <span className="grow min-w-0">
              <span className="block text-[14px] font-bold truncate">{c.name}</span>
              <span className="block text-[11px] text-ink-2">{c.line}</span>
            </span>
            {c.today
              ? <span className="text-[10px] font-bold tracking-[0.08em] text-signal shrink-0">TODAY ✓</span>
              : <Icon name="arrowRight" size={14} className="text-ink-3 shrink-0" />}
          </button>
        ))}
        {lifts.failed && <ReadFailed what={`The exercises for ${muscle}`} onRetry={lifts.retry} className="py-3" />}
        {q && namesFailed && <ReadFailed what="The exercise list" onRetry={retryNames} className="py-3" />}
        {choices && (!q || names) && shown.length === 0 && !newName && (
          <div className="py-3 text-[12px] text-ink-2 text-pretty">Nothing in your log feeds {muscle} yet.</div>
        )}
        {newName && (
          <button
            onClick={() => pick({ name: newName, timed: !!names?.find(newName)?.timed, sets: [] })}
            className="w-full flex items-center gap-2 min-h-[52px] mt-2 px-2.5 border border-ink rounded-[3px] text-[13px] font-semibold text-left cursor-pointer"
          >
            <Icon name="plus" size={14} className="shrink-0" />
            <span className="min-w-0 truncate">Log “{newName}” as a new exercise</span>
          </button>
        )}
      </BottomSheet>
    )
  }

  if (step === 'sets' && picked) {
    const movement = names?.movements.flatMap(a => a.choices).find(c => c.pattern === pattern)
    return (
      <BottomSheet
        onClose={onClose}
        label={`${picked.name} sets`}
        footer={
          <button onClick={save} disabled={saving || rows.length === 0} className={FOOT_BTN_SOLID}>
            {saving ? 'Saving…' : `Save ${rows.length} ${rows.length === 1 ? 'set' : 'sets'}`}
          </button>
        }
      >
        {stepHeader(picked.name.toUpperCase(), () => setStep('pick'))}
        {names && unknown(picked.name) && (
          <div className="mb-2">
            <MovementQuestion areas={names.movements} value={pattern} onChange={setPattern} thumb timed={timed} onTimed={setTimed} />
            {movement && !movement.muscles.some(m => m === muscle) && (
              <div className="mt-1 text-[11px] text-ink-2">That movement does not count for {muscle}.</div>
            )}
          </div>
        )}
        <div className="text-[11px] text-ink-3 mb-1">
          {picked.fromLast ? 'From last time. Step the numbers to today’s.' : 'Step the numbers to what you did.'}
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[34px_1fr_1fr_36px] gap-2 items-center min-h-[52px] border-b border-line">
            <span className="text-[10px] text-ink-3 tracking-[0.06em]">SET {i + 1}</span>
            {timed ? (
              <Stepper
                value={r.seconds ?? 0} unit="s" step={5} label={`Set ${i + 1} seconds`} numeric
                onChange={v => editRow(i, { reps: 1, seconds: Math.max(0, Math.floor(v)) })}
              />
            ) : (
              <Stepper
                value={r.reps} unit="reps" step={1} label={`Set ${i + 1} reps`} numeric
                onChange={v => editRow(i, { reps: Math.max(0, Math.floor(v)) })}
              />
            )}
            <Stepper
              value={r.weight} unit="kg" step={2.5} label={`Set ${i + 1} weight`}
              onChange={v => editRow(i, { weight: Math.max(0, v) })}
            />
            <button
              onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}
              aria-label={`Remove set ${i + 1}`}
              className="w-9 h-11 flex items-center justify-center cursor-pointer"
            >
              <Icon name="close" size={14} className="text-ink-3" />
            </button>
          </div>
        ))}
        <button
          onClick={() => setRows(rs => [...rs, rs.length ? { ...rs[rs.length - 1] } : startRow(timed)])}
          className="w-full min-h-[44px] mt-2 border border-dashed border-[#c9c9c7] rounded-[3px] text-[13px] font-semibold text-ink-2 cursor-pointer"
        >
          + Add a set
        </button>
        <div className="text-[10px] text-ink-3 mt-2 text-pretty">
          Saves to today’s session. Reps are what classify the sets into an adaptation.
        </div>
      </BottomSheet>
    )
  }

  return (
    <BottomSheet
      onClose={onClose}
      label={muscle}
      footer={
        <>
          {savedNote}
          <button onClick={() => setStep('pick')} className={`${FOOT_BTN_SOLID} flex items-center justify-center gap-[7px]`}>
            <Icon name="plus" size={16} />
            Log sets for {muscle}
          </button>
        </>
      }
    >
      {/* identity */}
      <SheetHeader title={muscle} onClose={onClose} />

      {view ? <MuscleReadout view={view} /> : failed && <ReadFailed what={muscle} onRetry={retry} className="mt-1 mb-3" />}
    </BottomSheet>
  )
}

/** The verdict's mark: a ring for work to do, a pause, a dash, a tick. */
const STANDING_ICON: Record<MuscleStanding, string> = {
  untrained: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
  gap: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
  recovering: 'M9 6v12M15 6v12',
  over: 'M5 12h14',
  close: 'M5 12l5 5L19 7',
}

const WEEK_INK: Record<MuscleWeek['tone'], string> = { none: '#e2e2e0', under: '#8f8f8f', met: '#1a1a1a' }

/** What the muscle's view says: verdict, dimensions, weeks, sources, mix. */
function MuscleReadout({ view }: { view: MuscleView }) {
  const { verdict, weeks, mix } = view
  const asks = verdict.standing === 'untrained' || verdict.standing === 'gap'
  return (
    <>
      {/* the one-line verdict: both dimensions at once */}
      <div className={`mt-2 px-[11px] py-[9px] border border-ink rounded-[3px] ${asks ? 'bg-ink text-white' : 'bg-white'}`}>
        <div className="flex items-center gap-[7px]">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={STANDING_ICON[verdict.standing]} />
          </svg>
          <span className="text-[15px] font-bold tracking-[-0.01em]">{verdict.text}</span>
        </div>
        <div className="text-[11px] leading-[1.35] mt-1 opacity-[0.82] text-pretty">{verdict.sub}</div>
      </div>

      {/* the two dimensions, split */}
      <div className="grid grid-cols-2 gap-2 mt-2.5">
        <Dimension label="STIMULUS" d={view.stimulus} />
        <Dimension label="RECOVERY" d={view.recovery} />
      </div>

      {/* recent volume, per week — history, not the fill's window */}
      <div className="mt-2.5 border border-line rounded-[3px] px-2.5 pt-2 pb-[9px]">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[8px] font-bold tracking-[0.12em] text-ink-3">{weeks.title}</span>
          <span className="grow" />
          <span className="text-[9px] text-ink-3">{weeks.target}</span>
        </div>
        <div className="flex items-end gap-[7px] h-[54px] mt-[7px]">
          {weeks.bars.map(w => (
            <div key={w.label} className="grow flex flex-col items-center justify-end gap-[3px] h-[54px]">
              <span className={`text-[9px] font-semibold ${w.tone === 'none' ? 'text-[#c9c9c7]' : 'text-ink'}`}>{w.value}</span>
              <div
                className="w-full rounded-[1px]"
                style={{ height: `${Math.max(2, Math.round(w.share * 40))}px`, background: WEEK_INK[w.tone] }}
              />
              <span className="text-[8px] text-ink-4">{w.label}</span>
            </div>
          ))}
        </div>
        <div className="h-px bg-line mt-0.5" />
      </div>

      {/* which exercises fed it, in the window */}
      <div className="mt-2.5">
        <div className="text-[8px] font-bold tracking-[0.12em] text-ink-3 mb-[5px]">WHAT FED IT</div>
        {view.fedBy.length === 0 ? (
          <div className="text-[11px] text-ink-2">{view.fedByNone}</div>
        ) : (
          <div className="flex flex-col gap-1">
            {view.fedBy.map(s => (
              <div key={s.exercise} className="flex items-baseline gap-2 text-[12px]">
                <span className="font-semibold">{s.exercise}</span>
                <span className="grow border-b border-dotted border-chrome" />
                <span className="text-ink-2">{s.sets}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* the four muscle-linked qualities — power reads per muscle (P2).
          Each count sits on its own window target, so the number is a
          judgement and not arithmetic left to the reader (064). Same ramp as
          the body map: these are muscle numbers, and the ramp is a muscle
          rule (063). */}
      <div className="mt-2.5">
        <div className="flex items-baseline gap-1.5 mb-[5px]">
          <span className="text-[8px] font-bold tracking-[0.12em] text-ink-3">{mix.title}</span>
          <span className="text-[8px] text-ink-4">— of its own target</span>
        </div>
        <div className="flex gap-1.5">
          {mix.items.map(q => (
            <div key={q.key} className="grow basis-0 border border-line rounded-[2px] px-1.5 pt-1 pb-[5px] text-center">
              <div className={`text-[13px] font-bold ${q.none ? 'text-ink-4' : 'text-ink'}`}>
                {q.value}
                <span className="text-[8px] font-normal text-ink-3">{q.of}</span>
              </div>
              <div className="h-[3px] mt-1 rounded-sm bg-line overflow-hidden">
                <div className="h-[3px] rounded-sm" style={{ width: `${q.pct}%`, background: RAMP[q.step] }} />
              </div>
              <div className="text-[7px] text-ink-3 tracking-[0.04em] mt-1">{q.label}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Dimension({ label, d }: { label: string; d: MuscleDimension }) {
  return (
    <div className="border border-line rounded-[3px] px-2.5 pt-2 pb-[9px]">
      <div className="text-[8px] font-bold tracking-[0.12em] text-ink-3">{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-[25px] font-bold tracking-[-0.03em]">{d.value}</span>
        <span className="text-[11px] text-ink-2">{d.unit}</span>
      </div>
      <div className="h-[5px] bg-line rounded-[2px] mt-[5px]">
        <div className="h-[5px] bg-ink rounded-[2px]" style={{ width: `${d.pct}%` }} />
      </div>
      <div className="text-[9px] text-ink-3 mt-1">{d.note}</div>
    </div>
  )
}

/** − value + around a typed field, every part a full thumb's height. */
function Stepper({ value, unit, step, label, numeric, onChange }: {
  value: number
  unit: string
  step: number
  label: string
  numeric?: boolean
  onChange: (v: number) => void
}) {
  // What the field shows while it is being typed in. An emptied field stays
  // empty, rather than snapping to 0 and putting a 0 in front of the next digit.
  const [draft, setDraft] = useState<string | null>(null)
  const bump = (d: number) => { setDraft(null); onChange(+(value + d).toFixed(2)) }
  const btn = 'w-9 h-11 shrink-0 flex items-center justify-center text-[18px] font-bold cursor-pointer'
  return (
    <div className="flex items-center h-11 border border-line rounded-[3px] min-w-0">
      <button onClick={() => bump(-step)} aria-label={`Less, ${label}`} className={btn}>−</button>
      <label className="grow min-w-0 flex items-baseline justify-center gap-0.5">
        <input
          type="number"
          inputMode={numeric ? 'numeric' : 'decimal'}
          step={step}
          value={draft ?? String(value)}
          onChange={e => {
            const typed = e.target.value
            setDraft(typed)
            if (typed === '') onChange(0)
            else if (Number.isFinite(+typed)) onChange(+typed)
          }}
          onBlur={() => setDraft(null)}
          aria-label={label}
          className="w-full min-w-0 h-11 text-center text-[15px] font-bold bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <span className="text-[10px] text-ink-3 shrink-0 pr-0.5">{unit}</span>
      </label>
      <button onClick={() => bump(step)} aria-label={`More, ${label}`} className={btn}>+</button>
    </div>
  )
}
