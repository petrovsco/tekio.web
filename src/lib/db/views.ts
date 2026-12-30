import type {
  AdaptationsView, CardioLens, CardioProgressView, CardioView, HomeView, MuscleView, QualityView, ReadinessView, WholeBodyQuality,
} from '@tekio/core'
import { api, body } from '../api'

// What Home prints, computed by the API (RFC 0118 step 1): the same answer the
// phone apps draw, so no client composes the verdict, the card or the map.
// `date` is the person's own day and `lastNight` the night that counts as last
// night, both read on the device, since a server cannot know either.
export const loadHomeView = (date: string, lastNight: string): Promise<HomeView> =>
  // The description types the view's fields from the core types; the API's
  // schema is held to `HomeView` itself.
  body(api.GET('/api/view/home', { params: { query: { date, lastNight } } })) as Promise<HomeView>

// What Adaptations prints (RFC 0118 step 2): its header, a map for each of the
// four muscle-linked qualities and the effort spectrum, in one answer, so
// switching the quality asks nothing more.
export const loadAdaptationsView = (date: string): Promise<AdaptationsView> =>
  body(api.GET('/api/view/adaptations', { params: { query: { date } } })) as Promise<AdaptationsView>

// What the readiness sheet prints (RFC 0118 step 3): the reading on the
// person's normal, the chart and the list of what can be logged. The API reads
// the week start from the profile, so only the day is sent.
export const loadReadinessView = (date: string): Promise<ReadinessView> =>
  body(api.GET('/api/view/readiness', { params: { query: { date } } })) as Promise<ReadinessView>

// Home's two drill-in sheets (RFC 0118): one muscle, by the name the map uses,
// and the sessions behind one whole-body tile.
export const loadMuscleView = (muscle: string, date: string): Promise<MuscleView> =>
  body(api.GET('/api/view/muscle', { params: { query: { date, muscle } } })) as Promise<MuscleView>

export const loadQualityView = (quality: WholeBodyQuality, date: string): Promise<QualityView> =>
  body(api.GET('/api/view/quality', { params: { query: { date, quality } } })) as Promise<QualityView>

// Cardio's history, every session in words, and its chart for one lens and
// filter in every time frame, so changing the frame asks nothing more.
export const loadCardioView = (date: string): Promise<CardioView> =>
  body(api.GET('/api/view/cardio', { params: { query: { date } } })) as Promise<CardioView>

export const loadCardioProgress = (lens: CardioLens, filter: string, date: string): Promise<CardioProgressView> =>
  body(api.GET('/api/view/cardio/progress', { params: { query: { date, lens, filter } } })) as Promise<CardioProgressView>
