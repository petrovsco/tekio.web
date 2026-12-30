import type { CardioLens } from '../../../types'

/**
 * Which sessions the Cardio screen is looking at (roadmap 076). One choice at
 * the top of the screen, and every card below follows it — the log form, the
 * progress chart and the history — so the screen never shows a sport chart
 * under a cardio form. Cardio comes first because it is the default; All is
 * last because it is the rarely needed one.
 */
export type Lens = CardioLens

export const LENSES: { value: Lens; label: string }[] = [
  { value: 'cardio', label: 'Cardio' },
  { value: 'sport', label: 'Sport' },
  { value: 'all', label: 'All' },
]
