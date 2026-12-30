import type { Adaptation, MuscleQuality } from '../../../types'

// Editorial short names for the Adaptations drill-down (roadmap 031). Home's
// whole-body tiles already say VO₂MAX / ANAEROBIC / ENDURANCE and its muscle
// sheet says MUSC. END — these are the same words so the two reads rhyme.

/** Uppercase labels for controls, band headings and sheet titles; the API's
 *  views print the same words. */
export const QUALITY_SHORT: Record<Adaptation, string> = {
  power: 'POWER',
  strength: 'STRENGTH',
  hypertrophy: 'HYPERTROPHY',
  muscular_endurance: 'MUSC. END',
  anaerobic_capacity: 'ANAEROBIC',
  vo2max: 'VO₂MAX',
  endurance: 'ENDURANCE',
}

/** The segmented control's order — the force–velocity continuum, fastest first
 *  (031 §7 decision 3), not MUSCLE_QUALITIES' declaration order. */
export const MAP_QUALITIES: MuscleQuality[] = ['power', 'strength', 'hypertrophy', 'muscular_endurance']

/** The spectrum's order — effort duration left→right: seconds, minutes, hours. */
export const SPECTRUM_QUALITIES = ['anaerobic_capacity', 'vo2max', 'endurance'] as const
