import type { CardioSessionRow } from '../../../types'
import { useAppStore } from '../../../store/app'
import type { useCardioView } from '../../../hooks/useCardioView'
import { Card, SecTitle } from '../../ui/Card'
import { RowActions } from '../../ui/Button'
import { HistoryList } from '../../ui/HistoryList'
import { Icon } from '../../ui/Icon'
import { MicroLabel } from '../../ui/Badges'
import { RatingRead } from '../../ui/Fields'
import { ReadFailed } from '../../ui/ReadFailed'
import type { Lens } from './lens'

/** One session as the API prints it (RFC 0118). The stroke icon separates the
 *  two kinds in one list; the emoji it replaced was chrome, not data (§7). A
 *  result is the word, not a colour: green for a win would be a second
 *  palette, and §1 has exactly one accent to spend. */
function SessionRow({ row, onEdit, onDelete }: { row: CardioSessionRow; onEdit: () => void; onDelete: () => void }) {
  const cardio = row.kind === 'cardio'
  return (
    <div className="py-2 border-b border-hairline last:border-0">
      <div className={`flex items-center justify-between ${cardio ? '' : 'gap-2'}`}>
        {/* Wraps under Cardio: with two labels beside it on a phone the name
            would otherwise truncate to "Indoor R…", and the name is the row. */}
        <div className={`flex items-center gap-1.5 min-w-0 ${cardio ? 'flex-wrap' : ''}`}>
          <Icon name={row.kind} size={13} className="text-ink-3 shrink-0" />
          <span className={`text-xs font-bold text-ink ${cardio ? '' : 'truncate'}`}>{row.name}</span>
          {row.labels.map(l => <MicroLabel key={l}>{l}</MicroLabel>)}
        </div>
        <RowActions label={row.day} className="ml-2" onEdit={onEdit} onDelete={onDelete} />
      </div>
      {(row.marks.length > 0 || row.rating !== null) && (
        <div className="flex flex-wrap items-center gap-1.5 mt-1">
          {row.marks.map(m => <MicroLabel key={m}>{m}</MicroLabel>)}
          {row.rating !== null && <RatingRead value={row.rating} />}
        </div>
      )}
      {row.facts && (
        <p className="text-[11px] text-ink-2 mt-1 tabular-nums">
          {row.facts}{cardio && row.notes ? ` — ${row.notes}` : ''}
        </p>
      )}
      {row.effect && <p className="text-[11px] text-ink-3 mt-0.5 tabular-nums">{row.effect}</p>}
      {row.people.map(p => <p key={p} className="text-[11px] text-ink-2 mt-1">{p}</p>)}
      {!cardio && row.notes && <p className="text-[11px] text-ink-3 italic mt-1">{row.notes}</p>}
    </div>
  )
}

const rowDate = (r: CardioSessionRow): string => r.date

/**
 * The history for what the lens admits (roadmap 076). Under All it is one
 * list for both capture paths: a sport session is cardio stimulus, so "what
 * did I do this week" is one list, and the icon on each row says which kind
 * it is. `history` is the tab's, which the log form reads too.
 */
export function SessionList({ lens, history }: { lens: Lens; history: ReturnType<typeof useCardioView> }) {
  const cardio = useAppStore(s => s.cardio)
  const sports = useAppStore(s => s.sports)
  const removeCardioEntry = useAppStore(s => s.removeCardioEntry)
  const removeSportEntry = useAppStore(s => s.removeSportEntry)
  const openEditModal = useAppStore(s => s.openEditModal)
  const { view, failed, retry } = history

  // A row leaves with its entry, without waiting for the next answer.
  const cardioById = new Map(cardio.map(d => [d.id, d]))
  const sportById = new Map(sports.map(d => [d.id, d]))
  const rows = view?.sessions.filter(r =>
    (lens === 'all' || r.kind === lens) && (r.kind === 'cardio' ? cardioById : sportById).has(r.id))

  const edit = (r: CardioSessionRow) => {
    if (r.kind === 'cardio') openEditModal({ type: 'cardio', record: cardioById.get(r.id)! })
    else openEditModal({ type: 'sport', record: sportById.get(r.id)! })
  }

  return (
    <Card>
      <SecTitle>Sessions</SecTitle>
      {failed && <ReadFailed what="Your sessions" onRetry={retry} />}
      {view && rows && (
        <HistoryList
          // A filter picked under one lens may name nothing under the next.
          key={lens}
          items={rows}
          getDate={rowDate}
          categories={view.names[lens]}
          categoryLabel="Type"
          matchesCategory={(r, cat) => r.name === cat}
          emptyMessage={lens === 'all' ? 'No sessions yet' : `No ${lens} sessions yet`}
          renderItem={r => (
            <SessionRow
              key={`${r.kind}-${r.id}`}
              row={r}
              onEdit={() => edit(r)}
              onDelete={() => (r.kind === 'cardio' ? removeCardioEntry(r.id) : removeSportEntry(r.id))}
            />
          )}
        />
      )}
    </Card>
  )
}
