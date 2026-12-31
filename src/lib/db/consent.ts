// The person's yes to keeping health data (RFC 0120). The words come from the
// API, which records the version that was on the screen.
import type { HealthConsent } from '../../types'
import { api, body, done } from '../api'

export const loadHealthConsent = (): Promise<HealthConsent> => body(api.GET('/api/consent/health'))

export const giveHealthConsent = (version: string): Promise<HealthConsent> =>
  body(api.PUT('/api/consent/health', { body: { version } }))

/** Erases every health reading the person has. */
export const withdrawHealthConsent = (): Promise<void> => done(api.DELETE('/api/consent/health'))
