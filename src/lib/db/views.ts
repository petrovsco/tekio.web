import type {
  AdaptationsView, CardioLens, CardioProgressView, CardioView, HomeView, MobilityView, MuscleView, ProfileView, QualityView,
  ReadinessView, WholeBodyQuality,
} from '@tekio/core'
import type { WeekView } from '@tekio/core/catalogue'
import { api, body } from '../api'
import { settingsWritten } from './user'

/** A view, asked for once the settings it may read are written. The description
 *  types a view's fields from the core types, and the API's schema is held to
 *  the core type itself. */
async function read<T>(ask: () => Parameters<typeof body>[0]): Promise<T> {
  await settingsWritten()
  return body(ask()) as Promise<T>
}

// What Home prints, computed by the API (RFC 0118 step 1): the same answer the
// phone apps draw, so no client composes the verdict, the card or the map.
// `date` is the person's own day and `lastNight` the night that counts as last
// night, both read on the device, since a server cannot know either.
export const loadHomeView = (date: string, lastNight: string): Promise<HomeView> =>
  read(() => api.GET('/api/view/home', { params: { query: { date, lastNight } } }))

// What Adaptations prints (RFC 0118 step 2): its header, a map for each of the
// four muscle-linked qualities and the effort spectrum, in one answer, so
// switching the quality asks nothing more.
export const loadAdaptationsView = (date: string): Promise<AdaptationsView> =>
  read(() => api.GET('/api/view/adaptations', { params: { query: { date } } }))

// What the readiness sheet prints (RFC 0118 step 3): the reading on the
// person's normal, the chart and the list of what can be logged. The API reads
// the week start from the profile, so only the day is sent.
export const loadReadinessView = (date: string): Promise<ReadinessView> =>
  read(() => api.GET('/api/view/readiness', { params: { query: { date } } }))

// Home's two drill-in sheets (RFC 0118): one muscle, by the name the map uses,
// and the sessions behind one whole-body tile.
export const loadMuscleView = (muscle: string, date: string): Promise<MuscleView> =>
  read(() => api.GET('/api/view/muscle', { params: { query: { date, muscle } } }))

export const loadQualityView = (quality: WholeBodyQuality, date: string): Promise<QualityView> =>
  read(() => api.GET('/api/view/quality', { params: { query: { date, quality } } }))

// Cardio's history, every session in words, and its chart for one lens and
// filter in every time frame, so changing the frame asks nothing more.
export const loadCardioView = (date: string): Promise<CardioView> =>
  read(() => api.GET('/api/view/cardio', { params: { query: { date } } }))

export const loadCardioProgress = (lens: CardioLens, filter: string, date: string): Promise<CardioProgressView> =>
  read(() => api.GET('/api/view/cardio/progress', { params: { query: { date, lens, filter } } }))

// Mobility: the week's minutes per muscle, each stretch over time and the history.
export const loadMobilityView = (date: string): Promise<MobilityView> =>
  read(() => api.GET('/api/view/mobility', { params: { query: { date } } }))

// Profile: what the max heart rate is and where it came from, and the ways
// readiness can be measured.
export const loadProfileView = (date: string): Promise<ProfileView> =>
  read(() => api.GET('/api/view/profile', { params: { query: { date } } }))

// What a week's planned lifts would leave short, for the week sheet's line.
export const loadWeekView = (start: string, date: string): Promise<WeekView> =>
  read(() => api.GET('/api/view/week', { params: { query: { date, start } } }))
