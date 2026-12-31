/** An error the app expects and explains to the person: an entry refused for
 *  what it holds, not a fault. It is never reported (RFC 0103); the API answers
 *  one with a 400 carrying its message (RFC 0094). */
export class KnownError extends Error {
  name = 'KnownError'
}

/** Health data the person chose not to have kept (RFC 0120). The question they
 *  said no to has already told them what was not saved. */
export class NotAgreed extends KnownError {
  name = 'NotAgreed'
}
