import { useAppStore } from '../../../store/app'
import { PlannedCard, PlanChips } from '../../ui/PlannedCard'
import type { PlannedExercise } from '../../../types'
import { fmtSet } from '../../../lib/sets'

/**
 * The day's planned exercises (RFC 0098), above the log form. A plan is a
 * prefill, never a log: "Log" hands its exercise and targets to the form, and
 * only saving the form makes it work. A planned superset is drawn as one
 * block: its own button logs the whole group as a superset, and Log on one of
 * its rows takes that lift alone, overriding the plan.
 */
export function PlanCard({ onForm, onLog, onLogGroup, onEdit, onAdd }: {
  /** The plans already on the log form: they leave the card while there. */
  onForm: ReadonlySet<string>
  onLog: (plan: PlannedExercise) => void
  /** Log superset: the group's plans as the card shows them. */
  onLogGroup: (plans: PlannedExercise[]) => void
  onEdit: (plan: PlannedExercise) => void
  /** Opens the plan sheet, for a new plan; from the week, on that day. */
  onAdd: (date?: string) => void
}) {
  const plans = useAppStore(s => s.plans)
  const removePlan = useAppStore(s => s.removePlan)
  const withToast = useAppStore(s => s.withToast)

  return (
    <PlannedCard
      plans={plans}
      isLogged={isLogged}
      onForm={p => onForm.has(p.id)}
      foldKey="tekio.planCard.folded"
      title={p => p.exercise}
      details={p => <PlanChips items={p.targets.map(fmtSet)} />}
      groupOf={p => p.supersetId}
      onLog={onLog}
      onLogGroup={onLogGroup}
      onEdit={onEdit}
      onRemove={p => withToast(() => removePlan(p.id), 'Plan removed')}
      onAdd={onAdd}
      kinds={['lifts']}
      weekAdds={[{ label: 'Lift', onAdd }]}
    />
  )
}

const isLogged = (p: PlannedExercise) => !!p.loggedAs
