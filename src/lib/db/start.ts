import { api, body } from '../api'

// Every row the app opens with, and its profile and sections, in one call to
// the API (RFC 0094 step 4). It replaced a query a table straight from the
// database once the two were timed on real start-ups: from a phone, the
// queries waited on the round trip to the database one by one, while beside it
// in Dublin they answer in tens of milliseconds each.
export const loadStart = () => body(api.GET('/api/start'))
