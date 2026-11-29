/**
 * Admin pages sit behind HTTP Basic Auth in proxy.ts, and the browser only
 * re-sends its cached Basic credentials when a request carries no
 * `Authorization` header of its own. If an admin page puts a Firebase ID token
 * in `Authorization: Bearer ...`, that replaces Basic, the proxy answers 401,
 * Chrome pops its native Sign in box and the fetch never settles (this is what
 * left /admin stuck on "Synchronizing system health...").
 *
 * So admin clients send the Firebase ID token on this dedicated header instead
 * and leave `Authorization` alone. After Basic Auth passes, proxy.ts moves the
 * token into `Authorization: Bearer <token>` for the downstream API route, where
 * lib/tribal/admin-auth.ts still verifies it cryptographically and enforces the
 * two-email, email-verified owner allowlist. The proxy never trusts the token.
 */
export const ADMIN_ID_TOKEN_HEADER = 'X-Firebase-ID-Token'

/** Firebase ID tokens are ~1 KB JWTs; anything far bigger is not one. */
export const ADMIN_ID_TOKEN_MAX_LENGTH = 8192

const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

/** Shape check only (not verification): three base64url segments, sane length. */
export function looksLikeIdToken(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= ADMIN_ID_TOKEN_MAX_LENGTH && JWT_SHAPE.test(value)
}

/** Headers an admin page adds to a same-origin fetch of an admin API. */
export function adminIdTokenHeaders(idToken: string | null | undefined): Record<string, string> {
  return idToken ? { [ADMIN_ID_TOKEN_HEADER]: idToken } : {}
}
