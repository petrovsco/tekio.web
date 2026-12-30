/** The check-in's five items, 1–5 with 5 always the good end (McLean 2010's
 * form; tekio.rfcs/grounding/0092-readiness-method.md). The ends say what 1
 * and 5 mean, so nobody has to flip a scale in their head. */
export const CHECK_IN_ITEMS = [
  { key: 'energy', label: 'Energy', low: 'drained', high: 'fresh' },
  { key: 'soreness', label: 'Soreness', low: 'very sore', high: 'none' },
  { key: 'sleepQuality', label: 'Sleep', low: 'awful', high: 'great' },
  { key: 'stress', label: 'Stress', low: 'very high', high: 'calm' },
  { key: 'mood', label: 'Mood', low: 'low', high: 'great' },
] as const
