import type { CardioFormat, CardioType, TimeFrame } from '../types'

/** What a form offers, in its order. */
export const CARDIO_TYPES: CardioType[] = ['Running', 'Cycling', 'Swimming', 'Indoor Rowing', 'Custom']
export const DONATION_TYPES = ['Full Blood', 'Plasma']

/** The chart's time frames; the API answers all of them at once. */
export const TIME_FRAMES: TimeFrame[] = ['All time', 'Last 30 days', 'Last 90 days', 'This year']

/** The two values `cardio_sessions.format` takes; a form leaves it unset when
 *  the session was neither in particular. */
export const CARDIO_FORMATS: { value: CardioFormat; label: string }[] = [
  { value: 'steady', label: 'Steady' },
  { value: 'intervals', label: 'Intervals' },
]

