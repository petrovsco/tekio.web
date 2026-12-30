import type { HomeView } from '@tekio/core'
import { api, body } from '../api'

// What Home prints, computed by the API (RFC 0118 step 1): the same answer the
// phone apps draw, so no client composes the verdict, the card or the map.
// `date` is the person's own day and `lastNight` the night that counts as last
// night, both read on the device, since a server cannot know either.
export const loadHomeView = (date: string, lastNight: string): Promise<HomeView> =>
  // The description types the view's fields from the core types; the API's
  // schema is held to `HomeView` itself.
  body(api.GET('/api/view/home', { params: { query: { date, lastNight } } })) as Promise<HomeView>
